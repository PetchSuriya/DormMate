package services

import (
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"dormmate-backend/domain/entities"
	"dormmate-backend/domain/repositories"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

var validCategories = map[string]bool{
	entities.CategoryElectrical:     true,
	entities.CategoryPlumbing:       true,
	entities.CategoryAirConditioner: true,
	entities.CategoryFurniture:      true,
	entities.CategoryInternet:       true,
	entities.CategoryOther:          true,
}

var validStatuses = map[string]bool{
	entities.StatusPending:    true,
	entities.StatusInProgress: true,
	entities.StatusDone:       true,
	entities.StatusCancelled:  true,
}

// nextStatuses: จากสถานะนี้ เปลี่ยนเป็นอะไรได้บ้าง (done / cancelled เปลี่ยนต่อไม่ได้)
var nextStatuses = map[string][]string{
	entities.StatusPending:    {entities.StatusInProgress, entities.StatusCancelled},
	entities.StatusInProgress: {entities.StatusDone, entities.StatusCancelled},
}

type CreateRepairInput struct {
	Category string
	Title    string
	Detail   string
}

type ListRepairsInput struct {
	Status   string
	Category string
	Page     int64
	Limit    int64
}

type IRepairsService interface {
	Create(actor entities.AuthUser, in CreateRepairInput) (*entities.Repair, error)
	List(actor entities.AuthUser, in ListRepairsInput) (*entities.RepairList, error)
	Get(actor entities.AuthUser, id string) (*entities.Repair, error)
	ChangeStatus(actor entities.AuthUser, id, status string, adminNote *string) (*entities.Repair, error)
	Cancel(actor entities.AuthUser, id string) (*entities.Repair, error)
	Summary(actor entities.AuthUser) (*entities.DashboardSummary, error)
}

type repairsService struct {
	RepairsRepository repositories.IRepairsRepository
	UsersRepository   repositories.IUsersRepository
}

func NewRepairsService(repairs repositories.IRepairsRepository, users repositories.IUsersRepository) IRepairsService {
	return &repairsService{RepairsRepository: repairs, UsersRepository: users}
}

// Create: POST /repairs (owner / tenant เท่านั้น)
func (sv *repairsService) Create(actor entities.AuthUser, in CreateRepairInput) (*entities.Repair, error) {
	if actor.IsAdmin() {
		return nil, ErrForbidden
	}

	title := strings.TrimSpace(in.Title)
	detail := strings.TrimSpace(in.Detail)
	if !validCategories[in.Category] {
		return nil, ValidationError{"กรุณาเลือกหมวดหมู่ให้ถูกต้อง"}
	}
	if n := utf8.RuneCountInString(title); n < 3 || n > 100 {
		return nil, ValidationError{"หัวข้อต้องมี 3–100 ตัวอักษร"}
	}
	if n := utf8.RuneCountInString(detail); n < 5 || n > 1000 {
		return nil, ValidationError{"รายละเอียดต้องมี 5–1000 ตัวอักษร"}
	}

	// userId, residentName, roomNo ดึงจาก user ของ token ไม่รับจาก frontend
	user, err := sv.UsersRepository.FindUserByID(actor.ID)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrUnauthorized
	}
	if err != nil {
		return nil, err
	}

	now := time.Now().UTC()
	repair := &entities.Repair{
		UserID:       user.ID,
		ResidentName: user.Name,
		RoomNo:       user.RoomNo,
		Category:     in.Category,
		Title:        title,
		Detail:       detail,
		Status:       entities.StatusPending,
		AdminNote:    "",
		CreatedAt:    now,
		UpdatedAt:    now,
	}
	if err := sv.RepairsRepository.Insert(repair); err != nil {
		return nil, err
	}
	return repair, nil
}

// List: GET /repairs (owner/tenant เห็นของตัวเอง, admin เห็นทั้งหมด)
func (sv *repairsService) List(actor entities.AuthUser, in ListRepairsInput) (*entities.RepairList, error) {
	if in.Status != "" && !validStatuses[in.Status] {
		return nil, ValidationError{"สถานะไม่ถูกต้อง"}
	}
	if in.Category != "" && !validCategories[in.Category] {
		return nil, ValidationError{"หมวดหมู่ไม่ถูกต้อง"}
	}

	page, limit := in.Page, in.Limit
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}

	filter := ownerFilter(actor)
	filter.Status = in.Status
	filter.Category = in.Category

	items, total, err := sv.RepairsRepository.List(filter, page, limit)
	if err != nil {
		return nil, err
	}

	return &entities.RepairList{
		Data: items,
		Pagination: entities.Pagination{
			Page:       page,
			Limit:      limit,
			Total:      total,
			TotalPages: (total + limit - 1) / limit, // ปัดขึ้น
		},
	}, nil
}

// Get: GET /repairs/:id
func (sv *repairsService) Get(actor entities.AuthUser, id string) (*entities.Repair, error) {
	return sv.findForActor(actor, id)
}

// ChangeStatus: PATCH /repairs/:id/status (admin เท่านั้น)
func (sv *repairsService) ChangeStatus(actor entities.AuthUser, id, status string, adminNote *string) (*entities.Repair, error) {
	if !actor.IsAdmin() {
		return nil, ErrForbidden
	}
	if !validStatuses[status] {
		return nil, ValidationError{"สถานะไม่ถูกต้อง"}
	}
	if adminNote != nil && utf8.RuneCountInString(*adminNote) > 500 {
		return nil, ValidationError{"หมายเหตุต้องไม่เกิน 500 ตัวอักษร"}
	}

	repair, err := sv.findForActor(actor, id)
	if err != nil {
		return nil, err
	}
	if !canChange(repair.Status, status) {
		if len(nextStatuses[repair.Status]) == 0 {
			return nil, ValidationError{"เปลี่ยนสถานะจาก " + repair.Status + " ไม่ได้"}
		}
		return nil, ValidationError{"เปลี่ยนสถานะจาก " + repair.Status + " เป็น " + status + " ไม่ได้"}
	}

	return sv.updateStatus(repair.ID, status, adminNote)
}

// Cancel: DELETE /repairs/:id (ไม่ลบจริง เปลี่ยนเป็น cancelled)
func (sv *repairsService) Cancel(actor entities.AuthUser, id string) (*entities.Repair, error) {
	repair, err := sv.findForActor(actor, id)
	if err != nil {
		return nil, err
	}

	if actor.IsAdmin() {
		if repair.Status == entities.StatusDone || repair.Status == entities.StatusCancelled {
			return nil, ValidationError{"ยกเลิกได้เฉพาะคำร้องที่ยังไม่เสร็จหรือยังไม่ถูกยกเลิก"}
		}
	} else if repair.Status != entities.StatusPending {
		return nil, ValidationError{"ยกเลิกได้เฉพาะคำร้องที่รอดำเนินการ"}
	}

	return sv.updateStatus(repair.ID, entities.StatusCancelled, nil)
}

// Summary: GET /dashboard/summary
func (sv *repairsService) Summary(actor entities.AuthUser) (*entities.DashboardSummary, error) {
	filter := ownerFilter(actor)

	counts, err := sv.RepairsRepository.CountByStatus(filter)
	if err != nil {
		return nil, err
	}

	latest, _, err := sv.RepairsRepository.List(filter, 1, 5)
	if err != nil {
		return nil, err
	}

	recent := []entities.RecentRepair{}
	for _, r := range latest {
		recent = append(recent, entities.RecentRepair{
			ID:        r.ID,
			RoomNo:    r.RoomNo,
			Title:     r.Title,
			Category:  r.Category,
			Status:    r.Status,
			CreatedAt: r.CreatedAt,
		})
	}

	result := entities.RepairCounts{
		Pending:    counts[entities.StatusPending],
		InProgress: counts[entities.StatusInProgress],
		Done:       counts[entities.StatusDone],
		Cancelled:  counts[entities.StatusCancelled],
	}
	result.Total = result.Pending + result.InProgress + result.Done + result.Cancelled

	return &entities.DashboardSummary{Repairs: result, RecentRepairs: recent}, nil
}

// ---------- helpers ----------

// ownerFilter: admin ไม่กรอง, owner/tenant กรองเฉพาะของตัวเอง
func ownerFilter(actor entities.AuthUser) repositories.RepairFilter {
	if actor.IsAdmin() {
		return repositories.RepairFilter{}
	}
	id := actor.ID
	return repositories.RepairFilter{UserID: &id}
}

// findForActor หาคำร้องจาก id แล้วเช็กสิทธิ์ (owner/tenant ดูได้แค่ของตัวเอง)
func (sv *repairsService) findForActor(actor entities.AuthUser, id string) (*entities.Repair, error) {
	objectID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, ErrNotFound // id ผิดรูปแบบ ถือว่าไม่พบ
	}

	repair, err := sv.RepairsRepository.FindByID(objectID)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	if !actor.IsAdmin() && repair.UserID != actor.ID {
		return nil, ErrForbidden
	}
	return repair, nil
}

func (sv *repairsService) updateStatus(id primitive.ObjectID, status string, adminNote *string) (*entities.Repair, error) {
	repair, err := sv.RepairsRepository.UpdateStatus(id, status, adminNote)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrNotFound
	}
	return repair, err
}

func canChange(from, to string) bool {
	for _, next := range nextStatuses[from] {
		if next == to {
			return true
		}
	}
	return false
}

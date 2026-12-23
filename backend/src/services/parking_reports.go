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

var validReportStatuses = map[string]bool{
	entities.ReportOpen:     true,
	entities.ReportResolved: true,
}

type CreateParkingReportInput struct {
	Plate    string
	Province string
	Note     string
}

type IParkingReportsService interface {
	Create(actor entities.AuthUser, in CreateParkingReportInput) (*entities.ParkingReport, error)
	List(status string, page, limit int64) (*entities.ParkingReportList, error)
	ChangeStatus(id, status string, adminNote *string) (*entities.ParkingReport, error)
}

type parkingReportsService struct {
	ReportsRepository  repositories.IParkingReportsRepository
	VehiclesRepository repositories.IVehiclesRepository
	UsersRepository    repositories.IUsersRepository
}

func NewParkingReportsService(reports repositories.IParkingReportsRepository, vehicles repositories.IVehiclesRepository, users repositories.IUsersRepository) IParkingReportsService {
	return &parkingReportsService{ReportsRepository: reports, VehiclesRepository: vehicles, UsersRepository: users}
}

// Create: POST /parking-reports (guard) roomNo กับ checkResult หาเองจากทะเบียน
func (sv *parkingReportsService) Create(actor entities.AuthUser, in CreateParkingReportInput) (*entities.ParkingReport, error) {
	plate := strings.TrimSpace(in.Plate)
	province := strings.TrimSpace(in.Province)
	note := strings.TrimSpace(in.Note)

	if n := utf8.RuneCountInString(plate); n < 2 || n > 20 {
		return nil, ValidationError{"ทะเบียนรถต้องมี 2–20 ตัวอักษร"}
	}
	if utf8.RuneCountInString(province) > 50 {
		return nil, ValidationError{"จังหวัดต้องไม่เกิน 50 ตัวอักษร"}
	}
	if n := utf8.RuneCountInString(note); n < 3 || n > 500 {
		return nil, ValidationError{"รายละเอียดต้องมี 3–500 ตัวอักษร"}
	}

	reporter, err := sv.UsersRepository.FindUserByID(actor.ID)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrUnauthorized
	}
	if err != nil {
		return nil, err
	}

	check, err := checkPlate(sv.VehiclesRepository, plate, province)
	if err != nil {
		return nil, err
	}
	roomNo := ""
	if check.Vehicle != nil {
		roomNo = check.Vehicle.RoomNo
		if province == "" {
			province = check.Vehicle.Province // ยามไม่ได้กรอกจังหวัด ใช้จังหวัดของรถที่เจอ
		}
	}

	now := time.Now().UTC()
	report := &entities.ParkingReport{
		Plate:        plate,
		Province:     province,
		RoomNo:       roomNo,
		CheckResult:  check.Result,
		Note:         note,
		ReportedBy:   reporter.ID,
		ReporterName: reporter.Name,
		Status:       entities.ReportOpen,
		AdminNote:    "",
		CreatedAt:    now,
		UpdatedAt:    now,
	}
	if err := sv.ReportsRepository.Insert(report); err != nil {
		return nil, err
	}
	return report, nil
}

// List: GET /parking-reports (admin)
func (sv *parkingReportsService) List(status string, page, limit int64) (*entities.ParkingReportList, error) {
	if status != "" && !validReportStatuses[status] {
		return nil, ValidationError{"สถานะไม่ถูกต้อง"}
	}
	page, limit = normalizePage(page, limit)

	reports, total, err := sv.ReportsRepository.List(status, page, limit)
	if err != nil {
		return nil, err
	}
	return &entities.ParkingReportList{Data: reports, Pagination: newPagination(page, limit, total)}, nil
}

// ChangeStatus: PATCH /parking-reports/:id/status (admin) open → resolved เท่านั้น
func (sv *parkingReportsService) ChangeStatus(id, status string, adminNote *string) (*entities.ParkingReport, error) {
	if status != entities.ReportResolved {
		return nil, ValidationError{"เปลี่ยนสถานะได้เป็น resolved เท่านั้น"}
	}
	if adminNote != nil && utf8.RuneCountInString(*adminNote) > 500 {
		return nil, ValidationError{"หมายเหตุต้องไม่เกิน 500 ตัวอักษร"}
	}
	objectID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, ErrNotFound
	}

	report, err := sv.ReportsRepository.FindByID(objectID)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if report.Status != entities.ReportOpen {
		return nil, ValidationError{"เรื่องนี้จัดการไปแล้ว"}
	}

	updated, err := sv.ReportsRepository.Resolve(objectID, adminNote)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ValidationError{"เรื่องนี้จัดการไปแล้ว"} // มีคนปิดเรื่องตัดหน้าไป
	}
	return updated, err
}

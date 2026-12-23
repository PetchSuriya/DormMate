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

var validVehicleTypes = map[string]bool{
	entities.VehicleCar:        true,
	entities.VehicleMotorcycle: true,
}

type CreateVehicleInput struct {
	Plate    string
	Province string
	Type     string
	Brand    string
	Color    string
}

type ListVehiclesInput struct {
	RoomNo string
	Status string
	Type   string
	Plate  string
	Page   int64
	Limit  int64
}

type IVehiclesService interface {
	Create(actor entities.AuthUser, in CreateVehicleInput) (*entities.Vehicle, error)
	ListMine(actor entities.AuthUser, status string) (*entities.MyVehicles, error)
	Cancel(actor entities.AuthUser, id string) (*entities.Vehicle, error)
	List(in ListVehiclesInput) (*entities.VehicleList, error)
	Check(plate, province string) (*entities.PlateCheck, error)
}

type vehiclesService struct {
	VehiclesRepository repositories.IVehiclesRepository
	UsersRepository    repositories.IUsersRepository
	MaxPerRoom         int64
}

func NewVehiclesService(vehicles repositories.IVehiclesRepository, users repositories.IUsersRepository, maxPerRoom int64) IVehiclesService {
	return &vehiclesService{VehiclesRepository: vehicles, UsersRepository: users, MaxPerRoom: maxPerRoom}
}

// NormalizePlate "กข 1234", "กข-1234" → "กข1234" ใช้ค้นหาและเช็กซ้ำ
func NormalizePlate(plate string) string {
	plate = strings.ToUpper(strings.TrimSpace(plate))
	return strings.NewReplacer(" ", "", "-", "").Replace(plate)
}

// Create: POST /vehicles (owner / tenant) userId, roomNo มาจาก user ของ token
func (sv *vehiclesService) Create(actor entities.AuthUser, in CreateVehicleInput) (*entities.Vehicle, error) {
	plate := strings.TrimSpace(in.Plate)
	province := strings.TrimSpace(in.Province)
	brand := strings.TrimSpace(in.Brand)
	color := strings.TrimSpace(in.Color)

	if n := utf8.RuneCountInString(plate); n < 2 || n > 20 {
		return nil, ValidationError{"ทะเบียนรถต้องมี 2–20 ตัวอักษร"}
	}
	if n := utf8.RuneCountInString(province); n < 2 || n > 50 {
		return nil, ValidationError{"จังหวัดต้องมี 2–50 ตัวอักษร"}
	}
	if !validVehicleTypes[in.Type] {
		return nil, ValidationError{"ประเภทรถต้องเป็น car หรือ motorcycle"}
	}
	if utf8.RuneCountInString(brand) > 50 {
		return nil, ValidationError{"ยี่ห้อต้องไม่เกิน 50 ตัวอักษร"}
	}
	if utf8.RuneCountInString(color) > 30 {
		return nil, ValidationError{"สีต้องไม่เกิน 30 ตัวอักษร"}
	}

	user, err := sv.currentUser(actor)
	if err != nil {
		return nil, err
	}
	if user.RoomNo == "" {
		return nil, ValidationError{"บัญชีนี้ไม่มีเลขห้อง"}
	}

	used, err := sv.VehiclesRepository.Count(repositories.VehicleFilter{RoomNo: user.RoomNo, Status: entities.StatusActive})
	if err != nil {
		return nil, err
	}
	if used >= sv.MaxPerRoom {
		return nil, QuotaError{Max: sv.MaxPerRoom}
	}

	now := time.Now().UTC()
	vehicle := &entities.Vehicle{
		UserID:          user.ID,
		RoomNo:          user.RoomNo,
		Plate:           plate,
		PlateNormalized: NormalizePlate(plate),
		Province:        province,
		Type:            in.Type,
		Brand:           brand,
		Color:           color,
		SlotNo:          nil,
		Status:          entities.StatusActive,
		CreatedAt:       now,
		UpdatedAt:       now,
	}
	err = sv.VehiclesRepository.Insert(vehicle)
	if errors.Is(err, repositories.ErrDuplicate) {
		return nil, ErrPlateExists // unique index (ทะเบียน + จังหวัด ของรถ active)
	}
	if err != nil {
		return nil, err
	}
	return vehicle, nil
}

// ListMine: GET /vehicles/me รถของห้องตัวเอง + โควตา
func (sv *vehiclesService) ListMine(actor entities.AuthUser, status string) (*entities.MyVehicles, error) {
	if status != "" && !validAccountStatuses[status] {
		return nil, ValidationError{"สถานะไม่ถูกต้อง"}
	}
	user, err := sv.currentUser(actor)
	if err != nil {
		return nil, err
	}

	vehicles, err := sv.VehiclesRepository.ListAll(repositories.VehicleFilter{RoomNo: user.RoomNo, Status: status})
	if err != nil {
		return nil, err
	}
	used, err := sv.VehiclesRepository.Count(repositories.VehicleFilter{RoomNo: user.RoomNo, Status: entities.StatusActive})
	if err != nil {
		return nil, err
	}
	return &entities.MyVehicles{
		Data:  vehicles,
		Quota: entities.VehicleQuota{Used: used, Max: sv.MaxPerRoom},
	}, nil
}

// Cancel: DELETE /vehicles/:id (soft delete) owner/tenant ได้เฉพาะรถห้องตัวเอง, admin ได้ทุกคัน
func (sv *vehiclesService) Cancel(actor entities.AuthUser, id string) (*entities.Vehicle, error) {
	objectID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, ErrNotFound
	}
	vehicle, err := sv.VehiclesRepository.FindByID(objectID)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	if !actor.IsAdmin() {
		user, err := sv.currentUser(actor)
		if err != nil {
			return nil, err
		}
		if user.RoomNo == "" || vehicle.RoomNo != user.RoomNo {
			return nil, ErrForbidden
		}
	}

	if vehicle.Status != entities.StatusActive {
		return nil, ValidationError{"รถคันนี้ถูกยกเลิกไปแล้ว"}
	}
	updated, err := sv.VehiclesRepository.Deactivate(objectID)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ValidationError{"รถคันนี้ถูกยกเลิกไปแล้ว"} // มีคนยกเลิกตัดหน้าไป
	}
	return updated, err
}

// List: GET /vehicles (admin)
func (sv *vehiclesService) List(in ListVehiclesInput) (*entities.VehicleList, error) {
	if in.Status != "" && !validAccountStatuses[in.Status] {
		return nil, ValidationError{"สถานะไม่ถูกต้อง"}
	}
	if in.Type != "" && !validVehicleTypes[in.Type] {
		return nil, ValidationError{"ประเภทรถไม่ถูกต้อง"}
	}
	page, limit := normalizePage(in.Page, in.Limit)

	filter := repositories.VehicleFilter{
		RoomNo:      strings.TrimSpace(in.RoomNo),
		Status:      in.Status,
		Type:        in.Type,
		PlateSearch: NormalizePlate(in.Plate),
	}
	vehicles, total, err := sv.VehiclesRepository.List(filter, page, limit)
	if err != nil {
		return nil, err
	}
	return &entities.VehicleList{Data: vehicles, Pagination: newPagination(page, limit, total)}, nil
}

// Check: GET /vehicles/check (guard, admin)
func (sv *vehiclesService) Check(plate, province string) (*entities.PlateCheck, error) {
	if NormalizePlate(plate) == "" {
		return nil, ValidationError{"กรุณากรอกทะเบียนรถ"}
	}
	return checkPlate(sv.VehiclesRepository, plate, province)
}

// checkPlate หา active ก่อน ถ้าไม่มีค่อยหา inactive ล่าสุด (ใช้ร่วมกับ parking reports)
func checkPlate(repo repositories.IVehiclesRepository, plate, province string) (*entities.PlateCheck, error) {
	normalized := NormalizePlate(plate)
	province = strings.TrimSpace(province)

	for _, status := range []string{entities.StatusActive, entities.StatusInactive} {
		vehicle, err := repo.FindLatestByPlate(normalized, province, status)
		if errors.Is(err, repositories.ErrNotFound) {
			continue
		}
		if err != nil {
			return nil, err
		}

		result := entities.CheckResident
		if status == entities.StatusInactive {
			result = entities.CheckInactive
		}
		return &entities.PlateCheck{
			Result: result,
			Vehicle: &entities.CheckVehicle{
				Plate:    vehicle.Plate,
				Province: vehicle.Province,
				RoomNo:   vehicle.RoomNo,
				Type:     vehicle.Type,
				Brand:    vehicle.Brand,
				Color:    vehicle.Color,
				Status:   vehicle.Status,
			},
		}, nil
	}
	return &entities.PlateCheck{Result: entities.CheckNotFound, Vehicle: nil}, nil
}

func (sv *vehiclesService) currentUser(actor entities.AuthUser) (*entities.User, error) {
	user, err := sv.UsersRepository.FindUserByID(actor.ID)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrUnauthorized
	}
	return user, err
}

package services

import (
	"errors"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"dormmate-backend/domain/entities"
	"dormmate-backend/domain/repositories"
	"dormmate-backend/src/middlewares"

	"go.mongodb.org/mongo-driver/bson/primitive"
	"golang.org/x/crypto/bcrypt"
)

var (
	phonePattern = regexp.MustCompile(`^[0-9]{9,10}$`)
	emailPattern = regexp.MustCompile(`^[^@\s]+@[^@\s]+\.[^@\s]+$`)
	hasLetter    = regexp.MustCompile(`[A-Za-z]`)
	hasDigit     = regexp.MustCompile(`[0-9]`)
)

// RegisterInput ข้อมูลที่ใช้สมัคร
type RegisterInput struct {
	Name     string
	Email    string
	Password string
	RoomNo   string
	Phone    string
	Role     string
}

var validAccountStatuses = map[string]bool{
	entities.StatusActive:   true,
	entities.StatusInactive: true,
}

// role ที่สมัครเองได้ (admin สร้างจาก DB เท่านั้น)
var registerRoles = map[string]bool{
	entities.RoleOwner:  true,
	entities.RoleTenant: true,
}

type usersService struct {
	UsersRepository repositories.IUsersRepository
}

type IUsersService interface {
	Register(in RegisterInput) (string, *entities.User, error)
	Login(email, password string) (string, *entities.User, error)
	GetMe(userID primitive.ObjectID) (*entities.User, error)
	UpdateMe(userID primitive.ObjectID, name string, phone *string) (*entities.User, error)
	EnsureActive(userID primitive.ObjectID) error

	// admin จัดการบัญชียาม
	CreateGuard(in CreateGuardInput) (*entities.User, error)
	ListGuards(status string, page, limit int64) (*entities.UserList, error)
	SetGuardStatus(id, status string) (*entities.User, error)
}

type CreateGuardInput struct {
	Name     string
	Email    string
	Password string
	Phone    string
}

func NewUsersService(repo repositories.IUsersRepository) IUsersService {
	return &usersService{
		UsersRepository: repo,
	}
}

// Register: POST /auth/register สมัครแล้วได้ token เลย (เหมือน login)
func (sv *usersService) Register(in RegisterInput) (string, *entities.User, error) {
	roomNo := strings.TrimSpace(in.RoomNo)
	role := strings.ToLower(strings.TrimSpace(in.Role))

	if n := utf8.RuneCountInString(roomNo); n < 1 || n > 10 {
		return "", nil, ValidationError{"กรุณากรอกเลขห้อง (ไม่เกิน 10 ตัวอักษร)"}
	}
	if !registerRoles[role] {
		return "", nil, ValidationError{"role ต้องเป็น owner หรือ tenant"}
	}

	user, err := sv.createUser(in.Name, in.Email, in.Password, in.Phone, roomNo, role)
	if err != nil {
		return "", nil, err
	}

	token, err := middlewares.GenerateJWTToken(user.ID.Hex(), user.Role)
	if err != nil {
		return "", nil, err
	}
	return token, user, nil
}

// CreateGuard: POST /admin/guards ยามไม่มีห้อง
func (sv *usersService) CreateGuard(in CreateGuardInput) (*entities.User, error) {
	return sv.createUser(in.Name, in.Email, in.Password, in.Phone, "", entities.RoleGuard)
}

// ListGuards: GET /admin/guards
func (sv *usersService) ListGuards(status string, page, limit int64) (*entities.UserList, error) {
	if status != "" && !validAccountStatuses[status] {
		return nil, ValidationError{"สถานะไม่ถูกต้อง"}
	}
	page, limit = normalizePage(page, limit)

	users, total, err := sv.UsersRepository.ListByRole(entities.RoleGuard, status, page, limit)
	if err != nil {
		return nil, err
	}
	return &entities.UserList{Data: users, Pagination: newPagination(page, limit, total)}, nil
}

// SetGuardStatus: PATCH /admin/guards/:id/status ใช้ได้กับบัญชี guard เท่านั้น
func (sv *usersService) SetGuardStatus(id, status string) (*entities.User, error) {
	if !validAccountStatuses[status] {
		return nil, ValidationError{"สถานะต้องเป็น active หรือ inactive"}
	}
	objectID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, ErrNotFound
	}

	user, err := sv.UsersRepository.UpdateStatus(objectID, entities.RoleGuard, status)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrNotFound // ไม่มี id นี้ หรือไม่ใช่ guard
	}
	return user, err
}

// EnsureActive ใช้ทุก request ที่มี token: บัญชีถูกปิด → ACCOUNT_DISABLED, ไม่มี user แล้ว → 401
func (sv *usersService) EnsureActive(userID primitive.ObjectID) error {
	user, err := sv.UsersRepository.FindUserByID(userID)
	if errors.Is(err, repositories.ErrNotFound) {
		return ErrUnauthorized
	}
	if err != nil {
		return err
	}
	if !user.IsActive() {
		return ErrAccountDisabled
	}
	return nil
}

// createUser ตรวจข้อมูลที่ใช้ร่วมกัน (ชื่อ อีเมล รหัสผ่าน เบอร์) แล้วบันทึก user ใหม่ที่ active
func (sv *usersService) createUser(name, email, password, phone, roomNo, role string) (*entities.User, error) {
	name = strings.TrimSpace(name)
	email = strings.ToLower(strings.TrimSpace(email))
	phone = strings.TrimSpace(phone)

	if n := utf8.RuneCountInString(name); n < 2 || n > 100 {
		return nil, ValidationError{"ชื่อต้องมี 2–100 ตัวอักษร"}
	}
	if !emailPattern.MatchString(email) {
		return nil, ValidationError{"รูปแบบอีเมลไม่ถูกต้อง"}
	}
	// bcrypt รับได้ไม่เกิน 72 byte
	if utf8.RuneCountInString(password) < 8 || len(password) > 72 {
		return nil, ValidationError{"รหัสผ่านต้องมี 8–72 ตัวอักษร"}
	}
	if !hasLetter.MatchString(password) || !hasDigit.MatchString(password) {
		return nil, ValidationError{"รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข"}
	}
	if phone != "" && !phonePattern.MatchString(phone) {
		return nil, ValidationError{"เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก"}
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}

	now := time.Now().UTC()
	user := &entities.User{
		Name:      name,
		Email:     email,
		Password:  string(hash),
		RoomNo:    roomNo,
		Phone:     phone,
		Role:      role,
		Status:    entities.StatusActive,
		CreatedAt: now,
		UpdatedAt: now,
	}
	err = sv.UsersRepository.CreateUser(user)
	if errors.Is(err, repositories.ErrDuplicate) {
		return nil, ErrEmailExists
	}
	if err != nil {
		return nil, err
	}
	return user, nil
}

func (sv *usersService) Login(email, password string) (string, *entities.User, error) {
	email = strings.ToLower(strings.TrimSpace(email))

	user, err := sv.UsersRepository.FindUserByEmail(email)
	if errors.Is(err, repositories.ErrNotFound) {
		return "", nil, ErrInvalidCredentials
	}
	if err != nil {
		return "", nil, err
	}

	if bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(password)) != nil {
		return "", nil, ErrInvalidCredentials
	}
	// เช็กหลังรหัสผ่านถูก จะได้ไม่บอกคนเดารหัสว่าบัญชีนี้มีอยู่
	if !user.IsActive() {
		return "", nil, ErrAccountDisabled
	}

	token, err := middlewares.GenerateJWTToken(user.ID.Hex(), user.Role)
	if err != nil {
		return "", nil, err
	}
	return token, user, nil
}

// GetMe: GET /users/me
func (sv *usersService) GetMe(userID primitive.ObjectID) (*entities.User, error) {
	user, err := sv.UsersRepository.FindUserByID(userID)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrUnauthorized // token ถูกแต่ไม่มี user นี้แล้ว
	}
	return user, err
}

// UpdateMe: PUT /users/me 
func (sv *usersService) UpdateMe(userID primitive.ObjectID, name string, phone *string) (*entities.User, error) {
	name = strings.TrimSpace(name)
	if n := utf8.RuneCountInString(name); n < 2 || n > 100 {
		return nil, ValidationError{"ชื่อต้องมี 2–100 ตัวอักษร"}
	}
	if phone != nil {
		p := strings.TrimSpace(*phone)
		if p != "" && !phonePattern.MatchString(p) {
			return nil, ValidationError{"เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก"}
		}
		phone = &p
	}

	user, err := sv.UsersRepository.UpdateProfile(userID, name, phone)
	if errors.Is(err, repositories.ErrNotFound) {
		return nil, ErrUnauthorized
	}
	return user, err
}

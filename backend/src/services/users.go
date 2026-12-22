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
}

func NewUsersService(repo repositories.IUsersRepository) IUsersService {
	return &usersService{
		UsersRepository: repo,
	}
}

// Register: POST /auth/register สมัครแล้วได้ token เลย (เหมือน login)
func (sv *usersService) Register(in RegisterInput) (string, *entities.User, error) {
	name := strings.TrimSpace(in.Name)
	email := strings.ToLower(strings.TrimSpace(in.Email))
	roomNo := strings.TrimSpace(in.RoomNo)
	phone := strings.TrimSpace(in.Phone)
	role := strings.ToLower(strings.TrimSpace(in.Role))

	if n := utf8.RuneCountInString(name); n < 2 || n > 100 {
		return "", nil, ValidationError{"ชื่อต้องมี 2–100 ตัวอักษร"}
	}
	if !emailPattern.MatchString(email) {
		return "", nil, ValidationError{"รูปแบบอีเมลไม่ถูกต้อง"}
	}
	// bcrypt รับได้ไม่เกิน 72 byte
	if utf8.RuneCountInString(in.Password) < 8 || len(in.Password) > 72 {
		return "", nil, ValidationError{"รหัสผ่านต้องมี 8–72 ตัวอักษร"}
	}
	if !hasLetter.MatchString(in.Password) || !hasDigit.MatchString(in.Password) {
		return "", nil, ValidationError{"รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข"}
	}
	if n := utf8.RuneCountInString(roomNo); n < 1 || n > 10 {
		return "", nil, ValidationError{"กรุณากรอกเลขห้อง (ไม่เกิน 10 ตัวอักษร)"}
	}
	if phone != "" && !phonePattern.MatchString(phone) {
		return "", nil, ValidationError{"เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก"}
	}
	if !registerRoles[role] {
		return "", nil, ValidationError{"role ต้องเป็น owner หรือ tenant"}
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if err != nil {
		return "", nil, err
	}

	now := time.Now().UTC()
	user := &entities.User{
		Name:      name,
		Email:     email,
		Password:  string(hash),
		RoomNo:    roomNo,
		Phone:     phone,
		Role:      role,
		CreatedAt: now,
		UpdatedAt: now,
	}
	err = sv.UsersRepository.CreateUser(user)
	if errors.Is(err, repositories.ErrDuplicate) {
		return "", nil, ErrEmailExists
	}
	if err != nil {
		return "", nil, err
	}

	token, err := middlewares.GenerateJWTToken(user.ID.Hex(), user.Role)
	if err != nil {
		return "", nil, err
	}
	return token, user, nil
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

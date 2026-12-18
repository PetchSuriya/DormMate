package services

import (
	"errors"
	"regexp"
	"strings"
	"unicode/utf8"

	"dormmate-backend/domain/entities"
	"dormmate-backend/domain/repositories"
	"dormmate-backend/src/middlewares"

	"go.mongodb.org/mongo-driver/bson/primitive"
	"golang.org/x/crypto/bcrypt"
)

var phonePattern = regexp.MustCompile(`^[0-9]{9,10}$`)

type usersService struct {
	UsersRepository repositories.IUsersRepository
}

type IUsersService interface {
	Login(email, password string) (string, *entities.User, error)
	GetMe(userID primitive.ObjectID) (*entities.User, error)
	UpdateMe(userID primitive.ObjectID, name string, phone *string) (*entities.User, error)
}

func NewUsersService(repo repositories.IUsersRepository) IUsersService {
	return &usersService{
		UsersRepository: repo,
	}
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

// UpdateMe: PUT /users/me แก้ได้แค่ name กับ phone (phone = nil คือไม่แก้)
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

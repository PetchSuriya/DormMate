package services

import "errors"

// error ที่ service ส่งให้ gateway แปลงเป็น HTTP status
var (
	ErrInvalidCredentials = errors.New("invalid credentials") // 401 INVALID_CREDENTIALS
	ErrUnauthorized       = errors.New("unauthorized")        // 401 UNAUTHORIZED
	ErrForbidden          = errors.New("forbidden")           // 403 FORBIDDEN
	ErrNotFound           = errors.New("not found")           // 404 NOT_FOUND
)

// ValidationError = ข้อมูลไม่ถูกต้อง (400 VALIDATION_ERROR) โดย Message เป็นภาษาไทยให้ frontend แสดงได้เลย
type ValidationError struct {
	Message string
}

func (e ValidationError) Error() string {
	return e.Message
}

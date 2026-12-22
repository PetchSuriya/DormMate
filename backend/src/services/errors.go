package services

import (
	"errors"
	"fmt"
)

var (
	ErrInvalidCredentials = errors.New("invalid credentials") // 401 INVALID_CREDENTIALS
	ErrUnauthorized       = errors.New("unauthorized")        // 401 UNAUTHORIZED
	ErrForbidden          = errors.New("forbidden")           // 403 FORBIDDEN
	ErrAccountDisabled    = errors.New("account disabled")    // 403 ACCOUNT_DISABLED
	ErrNotFound           = errors.New("not found")           // 404 NOT_FOUND
	ErrEmailExists        = errors.New("email exists")        // 409 EMAIL_EXISTS
	ErrPlateExists        = errors.New("plate exists")        // 409 PLATE_EXISTS
)

type ValidationError struct {
	Message string
}

func (e ValidationError) Error() string {
	return e.Message
}

// QuotaError 409 VEHICLE_QUOTA_EXCEEDED (เก็บจำนวนสูงสุดไว้ใส่ใน message)
type QuotaError struct {
	Max int64
}

func (e QuotaError) Error() string {
	return fmt.Sprintf("ห้องนี้ลงทะเบียนรถครบ %d คันแล้ว", e.Max)
}

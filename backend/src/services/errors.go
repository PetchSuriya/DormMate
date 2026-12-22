package services

import "errors"


var (
	ErrInvalidCredentials = errors.New("invalid credentials") // 401 INVALID_CREDENTIALS
	ErrUnauthorized       = errors.New("unauthorized")        // 401 UNAUTHORIZED
	ErrForbidden          = errors.New("forbidden")           // 403 FORBIDDEN
	ErrAccountDisabled    = errors.New("account disabled")    // 403 ACCOUNT_DISABLED
	ErrNotFound           = errors.New("not found")           // 404 NOT_FOUND
	ErrEmailExists         = errors.New("email exists")         // 409 EMAIL_EXISTS
)


type ValidationError struct {
	Message string
}

func (e ValidationError) Error() string {
	return e.Message
}

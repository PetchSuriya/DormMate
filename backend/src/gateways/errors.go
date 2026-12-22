package gateways

import (
	"errors"

	"dormmate-backend/src/services"
	"dormmate-backend/src/utils"

	"github.com/gofiber/fiber/v2"
)

func handleError(c *fiber.Ctx, err error) error {
	var validation services.ValidationError
	var quota services.QuotaError

	switch {
	case errors.As(err, &validation):
		return utils.Error(c, fiber.StatusBadRequest, "VALIDATION_ERROR", validation.Message)
	case errors.Is(err, services.ErrInvalidCredentials):
		return utils.Error(c, fiber.StatusUnauthorized, "INVALID_CREDENTIALS", "อีเมลหรือรหัสผ่านไม่ถูกต้อง")
	case errors.Is(err, services.ErrUnauthorized):
		return unauthorized(c)
	case errors.Is(err, services.ErrAccountDisabled):
		return utils.Error(c, fiber.StatusForbidden, "ACCOUNT_DISABLED", "บัญชีนี้ถูกปิดการใช้งาน กรุณาติดต่อนิติบุคคล")
	case errors.Is(err, services.ErrForbidden):
		return utils.Error(c, fiber.StatusForbidden, "FORBIDDEN", "ไม่มีสิทธิ์ทำรายการนี้")
	case errors.Is(err, services.ErrEmailExists):
		return utils.Error(c, fiber.StatusConflict, "EMAIL_EXISTS", "อีเมลนี้ถูกใช้แล้ว")
	case errors.As(err, &quota):
		return utils.Error(c, fiber.StatusConflict, "VEHICLE_QUOTA_EXCEEDED", quota.Error())
	case errors.Is(err, services.ErrPlateExists):
		return utils.Error(c, fiber.StatusConflict, "PLATE_EXISTS", "ทะเบียนนี้ถูกลงทะเบียนในระบบแล้ว")
	case errors.Is(err, services.ErrNotFound):
		return utils.Error(c, fiber.StatusNotFound, "NOT_FOUND", "ไม่พบข้อมูล")
	default:
		return utils.Error(c, fiber.StatusInternalServerError, "INTERNAL_ERROR", "เกิดข้อผิดพลาด กรุณาลองใหม่")
	}
}

func unauthorized(c *fiber.Ctx) error {
	return utils.Error(c, fiber.StatusUnauthorized, "UNAUTHORIZED", "กรุณาเข้าสู่ระบบ")
}

func badRequest(c *fiber.Ctx, message string) error {
	return utils.Error(c, fiber.StatusBadRequest, "VALIDATION_ERROR", message)
}

package utils

import (
		"github.com/gofiber/fiber/v2"
		"dormmate-backend/domain/entities"
)


func Error(c *fiber.Ctx, status int, code, message string) error {
    return c.Status(status).JSON(entities.ErrorResponse{
        Error: entities.ErrorDetail{Code: code, Message: message},
    })
}
package gateways

import (
	"dormmate-backend/src/services"

	"github.com/gofiber/fiber/v2"
)

type createGuardRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
	Phone    string `json:"phone"`
}

type setStatusRequest struct {
	Status string `json:"status"`
}

// POST /api/admin/guards (admin)
func (h *HTTPGateway) CreateGuard(c *fiber.Ctx) error {
	var req createGuardRequest
	if err := c.BodyParser(&req); err != nil {
		return badRequest(c, "รูปแบบข้อมูลไม่ถูกต้อง")
	}

	user, err := h.UserService.CreateGuard(services.CreateGuardInput{
		Name:     req.Name,
		Email:    req.Email,
		Password: req.Password,
		Phone:    req.Phone,
	})
	if err != nil {
		return handleError(c, err)
	}
	return c.Status(fiber.StatusCreated).JSON(user)
}

// GET /api/admin/guards?status=&page=&limit= (admin)
func (h *HTTPGateway) ListGuards(c *fiber.Ctx) error {
	result, err := h.UserService.ListGuards(
		c.Query("status"),
		int64(c.QueryInt("page", 1)),
		int64(c.QueryInt("limit", 20)),
	)
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(result)
}

// PATCH /api/admin/guards/:id/status (admin)
func (h *HTTPGateway) SetGuardStatus(c *fiber.Ctx) error {
	var req setStatusRequest
	if err := c.BodyParser(&req); err != nil {
		return badRequest(c, "รูปแบบข้อมูลไม่ถูกต้อง")
	}

	user, err := h.UserService.SetGuardStatus(c.Params("id"), req.Status)
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(user)
}

package gateways

import (
	"dormmate-backend/domain/entities"
	"dormmate-backend/src/middlewares"

	"github.com/gofiber/fiber/v2"
)

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type loginResponse struct {
	Token string         `json:"token"`
	User  *entities.User `json:"user"`
}

type updateMeRequest struct {
	Name  string  `json:"name"`
	Phone *string `json:"phone"` // pointer: ไม่ส่งมา = ไม่แก้เบอร์
}

// POST /api/auth/login
func (h *HTTPGateway) Login(c *fiber.Ctx) error {
	var req loginRequest
	if err := c.BodyParser(&req); err != nil || req.Email == "" || req.Password == "" {
		return badRequest(c, "กรุณากรอกอีเมลและรหัสผ่าน")
	}

	token, user, err := h.UserService.Login(req.Email, req.Password)
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(loginResponse{Token: token, User: user})
}

// GET /api/users/me
func (h *HTTPGateway) GetMe(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	user, err := h.UserService.GetMe(actor.ID)
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(user)
}

// PUT /api/users/me
func (h *HTTPGateway) UpdateMe(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	var req updateMeRequest
	if err := c.BodyParser(&req); err != nil {
		return badRequest(c, "รูปแบบข้อมูลไม่ถูกต้อง")
	}

	user, err := h.UserService.UpdateMe(actor.ID, req.Name, req.Phone)
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(user)
}

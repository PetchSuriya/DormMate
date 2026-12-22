package gateways

import (
	"dormmate-backend/domain/entities"
	"dormmate-backend/src/middlewares"
	"dormmate-backend/src/services"

	"github.com/gofiber/fiber/v2"
)

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type registerRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
	RoomNo   string `json:"roomNo"`
	Phone    string `json:"phone"`
	Role     string `json:"role"`
}

// ใช้ทั้ง login และ register
type loginResponse struct {
	Token string         `json:"token"`
	User  *entities.User `json:"user"`
}

type updateMeRequest struct {
	Name  string  `json:"name"`
	Phone *string `json:"phone"` // pointer: ไม่ส่งมา = ไม่แก้เบอร์
}

// POST /api/auth/register
func (h *HTTPGateway) Register(c *fiber.Ctx) error {
	var req registerRequest
	if err := c.BodyParser(&req); err != nil {
		return badRequest(c, "รูปแบบข้อมูลไม่ถูกต้อง")
	}

	token, user, err := h.UserService.Register(services.RegisterInput{
		Name:     req.Name,
		Email:    req.Email,
		Password: req.Password,
		RoomNo:   req.RoomNo,
		Phone:    req.Phone,
		Role:     req.Role,
	})
	if err != nil {
		return handleError(c, err)
	}
	return c.Status(fiber.StatusCreated).JSON(loginResponse{Token: token, User: user})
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

// RequireActive ใส่ต่อจาก SetJWtHeaderHandler: บัญชีถูกปิดหลัง login แล้ว → 403 ACCOUNT_DISABLED
func (h *HTTPGateway) RequireActive(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}
	if err := h.UserService.EnsureActive(actor.ID); err != nil {
		return handleError(c, err)
	}
	return c.Next()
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

package gateways

import (
	"dormmate-backend/src/middlewares"
	"dormmate-backend/src/services"

	"github.com/gofiber/fiber/v2"
)

type createRepairRequest struct {
	Category string `json:"category"`
	Title    string `json:"title"`
	Detail   string `json:"detail"`
}

type changeStatusRequest struct {
	Status    string  `json:"status"`
	AdminNote *string `json:"adminNote"`
}

// GET /api/repairs?status=&category=&page=&limit=
func (h *HTTPGateway) ListRepairs(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	result, err := h.RepairService.List(actor, services.ListRepairsInput{
		Status:   c.Query("status"),
		Category: c.Query("category"),
		Page:     int64(c.QueryInt("page", 1)),
		Limit:    int64(c.QueryInt("limit", 20)),
	})
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(result)
}

// POST /api/repairs
func (h *HTTPGateway) CreateRepair(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	var req createRepairRequest
	if err := c.BodyParser(&req); err != nil {
		return badRequest(c, "รูปแบบข้อมูลไม่ถูกต้อง")
	}

	repair, err := h.RepairService.Create(actor, services.CreateRepairInput{
		Category: req.Category,
		Title:    req.Title,
		Detail:   req.Detail,
	})
	if err != nil {
		return handleError(c, err)
	}
	return c.Status(fiber.StatusCreated).JSON(repair)
}

// GET /api/repairs/:id
func (h *HTTPGateway) GetRepair(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	repair, err := h.RepairService.Get(actor, c.Params("id"))
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(repair)
}

// PATCH /api/repairs/:id/status (admin)
func (h *HTTPGateway) ChangeRepairStatus(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	var req changeStatusRequest
	if err := c.BodyParser(&req); err != nil {
		return badRequest(c, "รูปแบบข้อมูลไม่ถูกต้อง")
	}

	repair, err := h.RepairService.ChangeStatus(actor, c.Params("id"), req.Status, req.AdminNote)
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(repair)
}

// DELETE /api/repairs/:id (ยกเลิก ไม่ลบจริง)
func (h *HTTPGateway) CancelRepair(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	repair, err := h.RepairService.Cancel(actor, c.Params("id"))
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(repair)
}

// GET /api/dashboard/summary
func (h *HTTPGateway) DashboardSummary(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	summary, err := h.RepairService.Summary(actor)
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(summary)
}

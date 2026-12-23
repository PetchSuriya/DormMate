package gateways

import (
	"dormmate-backend/src/middlewares"
	"dormmate-backend/src/services"

	"github.com/gofiber/fiber/v2"
)

type createParkingReportRequest struct {
	Plate    string `json:"plate"`
	Province string `json:"province"`
	Note     string `json:"note"`
}

// POST /api/parking-reports (guard)
func (h *HTTPGateway) CreateParkingReport(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	var req createParkingReportRequest
	if err := c.BodyParser(&req); err != nil {
		return badRequest(c, "รูปแบบข้อมูลไม่ถูกต้อง")
	}

	report, err := h.ParkingReportService.Create(actor, services.CreateParkingReportInput{
		Plate:    req.Plate,
		Province: req.Province,
		Note:     req.Note,
	})
	if err != nil {
		return handleError(c, err)
	}
	return c.Status(fiber.StatusCreated).JSON(report)
}

// GET /api/parking-reports?status=&page=&limit= (admin)
func (h *HTTPGateway) ListParkingReports(c *fiber.Ctx) error {
	result, err := h.ParkingReportService.List(
		c.Query("status"),
		int64(c.QueryInt("page", 1)),
		int64(c.QueryInt("limit", 20)),
	)
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(result)
}

// PATCH /api/parking-reports/:id/status (admin)
func (h *HTTPGateway) ChangeParkingReportStatus(c *fiber.Ctx) error {
	var req changeStatusRequest // ใช้ร่วมกับ repairs: { status, adminNote }
	if err := c.BodyParser(&req); err != nil {
		return badRequest(c, "รูปแบบข้อมูลไม่ถูกต้อง")
	}

	report, err := h.ParkingReportService.ChangeStatus(c.Params("id"), req.Status, req.AdminNote)
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(report)
}

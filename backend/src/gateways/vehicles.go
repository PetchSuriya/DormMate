package gateways

import (
	"dormmate-backend/src/middlewares"
	"dormmate-backend/src/services"

	"github.com/gofiber/fiber/v2"
)

type createVehicleRequest struct {
	Plate    string `json:"plate"`
	Province string `json:"province"`
	Type     string `json:"type"`
	Brand    string `json:"brand"`
	Color    string `json:"color"`
}

// POST /api/vehicles (owner, tenant)
func (h *HTTPGateway) CreateVehicle(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	var req createVehicleRequest
	if err := c.BodyParser(&req); err != nil {
		return badRequest(c, "รูปแบบข้อมูลไม่ถูกต้อง")
	}

	vehicle, err := h.VehicleService.Create(actor, services.CreateVehicleInput{
		Plate:    req.Plate,
		Province: req.Province,
		Type:     req.Type,
		Brand:    req.Brand,
		Color:    req.Color,
	})
	if err != nil {
		return handleError(c, err)
	}
	return c.Status(fiber.StatusCreated).JSON(vehicle)
}

// GET /api/vehicles/me?status= (owner, tenant)
func (h *HTTPGateway) MyVehicles(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	result, err := h.VehicleService.ListMine(actor, c.Query("status"))
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(result)
}

// DELETE /api/vehicles/:id (owner, tenant, admin)
func (h *HTTPGateway) CancelVehicle(c *fiber.Ctx) error {
	actor, ok := middlewares.GetAuthUser(c)
	if !ok {
		return unauthorized(c)
	}

	vehicle, err := h.VehicleService.Cancel(actor, c.Params("id"))
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(vehicle)
}

// GET /api/vehicles?roomNo=&status=&type=&plate=&page=&limit= (admin)
func (h *HTTPGateway) ListVehicles(c *fiber.Ctx) error {
	result, err := h.VehicleService.List(services.ListVehiclesInput{
		RoomNo: c.Query("roomNo"),
		Status: c.Query("status"),
		Type:   c.Query("type"),
		Plate:  c.Query("plate"),
		Page:   int64(c.QueryInt("page", 1)),
		Limit:  int64(c.QueryInt("limit", 20)),
	})
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(result)
}

// GET /api/vehicles/check?plate=&province= (guard, admin)
func (h *HTTPGateway) CheckPlate(c *fiber.Ctx) error {
	result, err := h.VehicleService.Check(c.Query("plate"), c.Query("province"))
	if err != nil {
		return handleError(c, err)
	}
	return c.JSON(result)
}

package gateways

import (
	service "dormmate-backend/src/services"

	"github.com/gofiber/fiber/v2"
)

type HTTPGateway struct {
	UserService    service.IUsersService
	RepairService  service.IRepairsService
	VehicleService service.IVehiclesService
}

func NewHTTPGateway(app *fiber.App, users service.IUsersService, repairs service.IRepairsService, vehicles service.IVehiclesService) {
	gateway := &HTTPGateway{
		UserService:    users,
		RepairService:  repairs,
		VehicleService: vehicles,
	}

	RegisterRoutes(*gateway, app)
}

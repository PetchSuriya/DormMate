package gateways

import (
	service "dormmate-backend/src/services"

	"github.com/gofiber/fiber/v2"
)

type HTTPGateway struct {
	UserService    service.IUsersService
	RepairService  service.IRepairsService
	VehicleService service.IVehiclesService

	ParkingReportService service.IParkingReportsService
}

func NewHTTPGateway(app *fiber.App, users service.IUsersService, repairs service.IRepairsService, vehicles service.IVehiclesService, reports service.IParkingReportsService) {
	gateway := &HTTPGateway{
		UserService:    users,
		RepairService:  repairs,
		VehicleService: vehicles,

		ParkingReportService: reports,
	}

	RegisterRoutes(*gateway, app)
}

package gateways

import (
	service "dormmate-backend/src/services"

	"github.com/gofiber/fiber/v2"
)

type HTTPGateway struct {
	UserService   service.IUsersService
	RepairService service.IRepairsService
}

func NewHTTPGateway(app *fiber.App, users service.IUsersService, repairs service.IRepairsService) {
	gateway := &HTTPGateway{
		UserService:   users,
		RepairService: repairs,
	}

	RegisterRoutes(*gateway, app)
}

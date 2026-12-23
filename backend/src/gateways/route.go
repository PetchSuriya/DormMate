package gateways

import (
	"dormmate-backend/domain/entities"
	"dormmate-backend/src/middlewares"

	"github.com/gofiber/fiber/v2"
)

const (
	owner  = entities.RoleOwner
	tenant = entities.RoleTenant
	admin  = entities.RoleAdmin
	guard  = entities.RoleGuard
)

// RegisterRoutes
func RegisterRoutes(gateway HTTPGateway, app *fiber.App) {
	api := app.Group("/api")

	// 🔒 = token ถูกต้อง + บัญชียัง active
	requireLogin := []fiber.Handler{middlewares.SetJWtHeaderHandler(), gateway.RequireActive}
	role := middlewares.RequireRole

	// 1. Auth
	auth := api.Group("/auth")
	auth.Post("/register", gateway.Register)
	auth.Post("/login", gateway.Login)

	// 2. Profile (ทุก role รวม guard)
	users := api.Group("/users", requireLogin...)
	users.Get("/me", gateway.GetMe)
	users.Put("/me", gateway.UpdateMe)

	// 3. Fix Request (guard เรียกไม่ได้)
	repairs := api.Group("/repairs", requireLogin...)
	repairs.Get("/", role(owner, tenant, admin), gateway.ListRepairs)
	repairs.Post("/", role(owner, tenant), gateway.CreateRepair)
	repairs.Get("/:id", role(owner, tenant, admin), gateway.GetRepair)
	repairs.Patch("/:id/status", role(admin), gateway.ChangeRepairStatus)
	repairs.Delete("/:id", role(owner, tenant, admin), gateway.CancelRepair)

	// 4. Dashboard
	api.Get("/dashboard/summary", append(requireLogin, role(owner, tenant, admin), gateway.DashboardSummary)...)

	// 5. Admin: บัญชียาม
	guards := api.Group("/admin/guards", append(requireLogin, role(admin))...)
	guards.Post("/", gateway.CreateGuard)
	guards.Get("/", gateway.ListGuards)
	guards.Patch("/:id/status", gateway.SetGuardStatus)

	// 6. Vehicles
	vehicles := api.Group("/vehicles", requireLogin...)
	vehicles.Post("/", role(owner, tenant), gateway.CreateVehicle)
	vehicles.Get("/me", role(owner, tenant), gateway.MyVehicles)
	vehicles.Get("/check", role(guard, admin), gateway.CheckPlate)
	vehicles.Get("/", role(admin), gateway.ListVehicles)
	vehicles.Delete("/:id", role(owner, tenant, admin), gateway.CancelVehicle)

	// 7. Parking Reports (ยามแจ้งนิติ)
	reports := api.Group("/parking-reports", requireLogin...)
	reports.Post("/", role(guard), gateway.CreateParkingReport)
	reports.Get("/", role(admin), gateway.ListParkingReports)
	reports.Patch("/:id/status", role(admin), gateway.ChangeParkingReportStatus)
}

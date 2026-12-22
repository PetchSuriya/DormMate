package gateways

import (
	"dormmate-backend/src/middlewares"

	"github.com/gofiber/fiber/v2"
)

// RegisterRoutes
func RegisterRoutes(gateway HTTPGateway, app *fiber.App) {
	api := app.Group("/api")
	requireLogin := middlewares.SetJWtHeaderHandler() // 🔒
	requireAdmin := middlewares.RequireAdmin()        // 👑

	// 1. Auth
	auth := api.Group("/auth")
	auth.Post("/register", gateway.Register)
	auth.Post("/login", gateway.Login)

	// 2. Profile 
	users := api.Group("/users", requireLogin)
	users.Get("/me", gateway.GetMe)
	users.Put("/me", gateway.UpdateMe)

	// 3. Fix Request 
	repairs := api.Group("/repairs", requireLogin)
	repairs.Get("/", gateway.ListRepairs)
	repairs.Post("/", gateway.CreateRepair)
	repairs.Get("/:id", gateway.GetRepair)
	repairs.Patch("/:id/status", requireAdmin, gateway.ChangeRepairStatus)
	repairs.Delete("/:id", gateway.CancelRepair)

	// 4. Dashboard 
	api.Get("/dashboard/summary", requireLogin, gateway.DashboardSummary)
}

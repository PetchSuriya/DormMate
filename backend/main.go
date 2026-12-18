package main

import (
	"dormmate-backend/configuration"
	ds "dormmate-backend/domain/datasources"
	repo "dormmate-backend/domain/repositories"
	gw "dormmate-backend/src/gateways"
	"dormmate-backend/src/middlewares"
	sv "dormmate-backend/src/services"
	"log"
	"os"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/joho/godotenv"
)

func main() {

	// // // remove this before deploy ###################
	err := godotenv.Load()
	if err != nil {
		log.Fatal("Error loading .env file")
	}
	// /// ############################################

	app := fiber.New(configuration.NewFiberConfiguration())
	middlewares.Logger(app)
	app.Use(recover.New())
	app.Use(cors.New())

	mongodb := ds.NewMongoDB(10)

	userRepo := repo.NewUsersRepository(mongodb)
	repairRepo := repo.NewRepairsRepository(mongodb)

	userService := sv.NewUsersService(userRepo)
	repairService := sv.NewRepairsService(repairRepo, userRepo)

	gw.NewHTTPGateway(app, userService, repairService)

	PORT := os.Getenv("PORT")

	if PORT == "" {
		PORT = "8080"
	}

	app.Listen(":" + PORT)
}

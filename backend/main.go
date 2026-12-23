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
	"strconv"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/joho/godotenv"
)

func main() {

	// ในเครื่องใช้ไฟล์ .env ส่วนบน Render ไม่มีไฟล์นี้ ใช้ค่าจากหน้า Environment แทน
	if err := godotenv.Load(); err != nil {
		log.Println("no .env file, using environment variables")
	}

	// ถ้าลืมตั้งค่าพวกนี้ ให้หยุดเลย ไม่งั้น JWT จะถูก sign ด้วย key ว่างและปลอม token ได้
	for _, k := range []string{"JWT_SECRET_KEY", "MONGODB_URI", "DATABASE_NAME"} {
		if os.Getenv(k) == "" {
			log.Fatalf("missing environment variable %s", k)
		}
	}

	app := fiber.New(configuration.NewFiberConfiguration())
	middlewares.Logger(app)
	app.Use(recover.New())
	app.Use(cors.New())

	mongodb := ds.NewMongoDB(10)

	userRepo := repo.NewUsersRepository(mongodb)
	repairRepo := repo.NewRepairsRepository(mongodb)
	vehicleRepo := repo.NewVehiclesRepository(mongodb)
	reportRepo := repo.NewParkingReportsRepository(mongodb)

	userService := sv.NewUsersService(userRepo)
	repairService := sv.NewRepairsService(repairRepo, userRepo)
	vehicleService := sv.NewVehiclesService(vehicleRepo, userRepo, maxVehiclesPerRoom())

	reportService := sv.NewParkingReportsService(reportRepo, vehicleRepo, userRepo)

	gw.NewHTTPGateway(app, userService, repairService, vehicleService, reportService)

	PORT := os.Getenv("PORT")

	if PORT == "" {
		PORT = "8080"
	}

	log.Fatal(app.Listen(":" + PORT))
}

// maxVehiclesPerRoom อ่านโควตารถต่อห้องจาก env MAX_VEHICLES_PER_ROOM (default 2)
func maxVehiclesPerRoom() int64 {
	n, err := strconv.ParseInt(os.Getenv("MAX_VEHICLES_PER_ROOM"), 10, 64)
	if err != nil || n < 1 {
		return 2
	}
	return n
}

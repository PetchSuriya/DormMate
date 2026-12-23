// Seed creates the test accounts listed in docs/api-spec.md.
//
// Run from the backend folder:  go run ./cmd/seed
// Safe to run more than once: an account whose email already exists is left unchanged.
package main

import (
	"context"
	"log"
	"os"
	"time"

	ds "dormmate-backend/domain/datasources"
	"dormmate-backend/src/services"

	"github.com/joho/godotenv"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
	"golang.org/x/crypto/bcrypt"
)

type seedUser struct {
	Name   string
	Email  string
	RoomNo string
	Phone  string
	Role   string
}

const defaultPassword = "password123"

type seedVehicle struct {
	OwnerEmail string
	Plate      string
	Province   string
	Type       string
	Brand      string
	Color      string
	Status     string
}

var vehicles = []seedVehicle{
	{OwnerEmail: "owner@dormmate.test", Plate: "กข 1234", Province: "เชียงราย", Type: "car", Brand: "Toyota", Color: "ขาว", Status: "active"},
	{OwnerEmail: "tenant@dormmate.test", Plate: "1กค 5678", Province: "เชียงราย", Type: "motorcycle", Brand: "Honda", Color: "ดำ", Status: "active"},
	{OwnerEmail: "owner@dormmate.test", Plate: "ขค 9999", Province: "เชียงราย", Type: "car", Brand: "Honda", Color: "เทา", Status: "inactive"}, // ไว้เดโมผล inactive
}

var users = []seedUser{
	{Name: "สมชาย ใจดี", Email: "owner@dormmate.test", RoomNo: "305", Phone: "0812345678", Role: "owner"},
	{Name: "สมหญิง รักสะอาด", Email: "tenant@dormmate.test", RoomNo: "412", Phone: "0823456789", Role: "tenant"},
	{Name: "นิติบุคคล DormMate", Email: "admin@dormmate.test", RoomNo: "admin", Phone: "0834567890", Role: "admin"},
	{Name: "สมศักดิ์ เฝ้าดี", Email: "guard@dormmate.test", RoomNo: "", Phone: "0845678901", Role: "guard"},
}

func main() {
	if err := godotenv.Load(); err != nil {
		log.Fatal("cannot load .env (run this from the backend folder): ", err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	db := ds.NewMongoDB(1)
	defer db.MongoDB.Disconnect(ctx)

	if err := db.MongoDB.Ping(ctx, nil); err != nil {
		log.Fatal("cannot connect to MongoDB: ", err)
	}

	coll := db.MongoDB.Database(os.Getenv("DATABASE_NAME")).Collection("users")

	// One account per email, enforced by MongoDB itself.
	_, err := coll.Indexes().CreateOne(ctx, mongo.IndexModel{
		Keys:    bson.D{{Key: "email", Value: 1}},
		Options: options.Index().SetUnique(true),
	})
	if err != nil {
		log.Fatal("cannot create unique index on email: ", err)
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(defaultPassword), bcrypt.DefaultCost)
	if err != nil {
		log.Fatal("cannot hash password: ", err)
	}

	now := time.Now().UTC()
	for _, u := range users {
		// $setOnInsert writes only when the email is new, so existing accounts are not overwritten.
		res, err := coll.UpdateOne(ctx,
			bson.M{"email": u.Email},
			bson.M{"$setOnInsert": bson.M{
				"name":      u.Name,
				"email":     u.Email,
				"password":  string(hash),
				"roomNo":    u.RoomNo,
				"phone":     u.Phone,
				"role":      u.Role,
				"status":    "active",
				"createdAt": now,
				"updatedAt": now,
			}},
			options.Update().SetUpsert(true),
		)
		if err != nil {
			log.Fatalf("cannot seed %s: %v", u.Email, err)
		}

		if res.UpsertedCount == 1 {
			log.Printf("created  %-22s role=%s", u.Email, u.Role)
		} else {
			log.Printf("skipped  %-22s (already exists)", u.Email)
		}
	}

	seedVehicles(ctx, db.MongoDB.Database(os.Getenv("DATABASE_NAME")), now)

	log.Printf("done. password for every account: %s", defaultPassword)
}

// seedVehicles ใส่รถทดสอบ รถที่มีอยู่แล้ว (ทะเบียน + จังหวัด + สถานะเดียวกัน) ไม่สร้างซ้ำ
func seedVehicles(ctx context.Context, db *mongo.Database, now time.Time) {
	usersColl := db.Collection("users")
	vehiclesColl := db.Collection("vehicles")

	for _, v := range vehicles {
		var owner struct {
			ID     interface{} `bson:"_id"`
			RoomNo string      `bson:"roomNo"`
		}
		if err := usersColl.FindOne(ctx, bson.M{"email": v.OwnerEmail}).Decode(&owner); err != nil {
			log.Fatalf("cannot find %s for vehicle %s: %v", v.OwnerEmail, v.Plate, err)
		}

		normalized := services.NormalizePlate(v.Plate)
		res, err := vehiclesColl.UpdateOne(ctx,
			bson.M{"plateNormalized": normalized, "province": v.Province, "status": v.Status},
			bson.M{"$setOnInsert": bson.M{
				"userId":          owner.ID,
				"roomNo":          owner.RoomNo,
				"plate":           v.Plate,
				"plateNormalized": normalized,
				"province":        v.Province,
				"type":            v.Type,
				"brand":           v.Brand,
				"color":           v.Color,
				"slotNo":          nil,
				"status":          v.Status,
				"createdAt":       now,
				"updatedAt":       now,
			}},
			options.Update().SetUpsert(true),
		)
		if err != nil {
			log.Fatalf("cannot seed vehicle %s: %v", v.Plate, err)
		}

		if res.UpsertedCount == 1 {
			log.Printf("created  vehicle %-10s room=%s status=%s", v.Plate, owner.RoomNo, v.Status)
		} else {
			log.Printf("skipped  vehicle %-10s (already exists)", v.Plate)
		}
	}
}

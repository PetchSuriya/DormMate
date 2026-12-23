package repositories

import (
	"context"
	"errors"
	"log"
	"os"
	"regexp"
	"time"

	. "dormmate-backend/domain/datasources"
	"dormmate-backend/domain/entities"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type VehicleFilter struct {
	RoomNo      string
	Status      string
	Type        string
	PlateSearch string // ค้นบางส่วนจาก plateNormalized (ส่งแบบ normalize แล้ว)
}

func (f VehicleFilter) toBSON() bson.M {
	filter := bson.M{}
	if f.RoomNo != "" {
		filter["roomNo"] = f.RoomNo
	}
	if f.Status != "" {
		filter["status"] = f.Status
	}
	if f.Type != "" {
		filter["type"] = f.Type
	}
	if f.PlateSearch != "" {
		filter["plateNormalized"] = bson.M{"$regex": regexp.QuoteMeta(f.PlateSearch)}
	}
	return filter
}

type IVehiclesRepository interface {
	Insert(vehicle *entities.Vehicle) error
	FindByID(id primitive.ObjectID) (*entities.Vehicle, error)
	List(filter VehicleFilter, page, limit int64) ([]entities.Vehicle, int64, error)
	ListAll(filter VehicleFilter) ([]entities.Vehicle, error)
	Count(filter VehicleFilter) (int64, error)
	Deactivate(id primitive.ObjectID) (*entities.Vehicle, error)
	FindLatestByPlate(plateNormalized, province, status string) (*entities.Vehicle, error)
}

type vehiclesRepository struct {
	Context    context.Context
	Collection *mongo.Collection
}

func NewVehiclesRepository(db *MongoDB) IVehiclesRepository {
	repo := &vehiclesRepository{
		Context:    db.Context,
		Collection: db.MongoDB.Database(os.Getenv("DATABASE_NAME")).Collection("vehicles"),
	}

	_, err := repo.Collection.Indexes().CreateMany(repo.Context, []mongo.IndexModel{
		{Keys: bson.D{{Key: "roomNo", Value: 1}, {Key: "status", Value: 1}}},
		{Keys: bson.D{{Key: "userId", Value: 1}}},
		// ทะเบียน + จังหวัด ห้ามซ้ำ เฉพาะรถที่ active (ยกเลิกแล้วลงใหม่ได้)
		{
			Keys: bson.D{{Key: "plateNormalized", Value: 1}, {Key: "province", Value: 1}},
			Options: options.Index().SetUnique(true).
				SetPartialFilterExpression(bson.M{"status": entities.StatusActive}),
		},
	})
	if err != nil {
		log.Println("cannot create vehicles indexes:", err)
	}
	return repo
}

func (repo *vehiclesRepository) Insert(vehicle *entities.Vehicle) error {
	result, err := repo.Collection.InsertOne(repo.Context, vehicle)
	if mongo.IsDuplicateKeyError(err) {
		return ErrDuplicate
	}
	if err != nil {
		return err
	}
	vehicle.ID = result.InsertedID.(primitive.ObjectID)
	return nil
}

func (repo *vehiclesRepository) FindByID(id primitive.ObjectID) (*entities.Vehicle, error) {
	return repo.findOne(bson.M{"_id": id}, nil)
}

// List คืนรถหน้าที่ขอ (ใหม่ → เก่า) กับจำนวนทั้งหมด
func (repo *vehiclesRepository) List(filter VehicleFilter, page, limit int64) ([]entities.Vehicle, int64, error) {
	query := filter.toBSON()
	total, err := repo.Collection.CountDocuments(repo.Context, query)
	if err != nil {
		return nil, 0, err
	}
	vehicles, err := repo.find(query, options.Find().SetSkip((page-1)*limit).SetLimit(limit))
	return vehicles, total, err
}

// ListAll คืนรถทั้งหมดที่ตรงเงื่อนไข (ใหม่ → เก่า) ใช้กับรถของห้องซึ่งมีไม่กี่คัน
func (repo *vehiclesRepository) ListAll(filter VehicleFilter) ([]entities.Vehicle, error) {
	return repo.find(filter.toBSON(), options.Find())
}

func (repo *vehiclesRepository) Count(filter VehicleFilter) (int64, error) {
	return repo.Collection.CountDocuments(repo.Context, filter.toBSON())
}

// Deactivate เปลี่ยนรถ active เป็น inactive (ถ้าไม่ active อยู่แล้ว = ไม่พบ)
func (repo *vehiclesRepository) Deactivate(id primitive.ObjectID) (*entities.Vehicle, error) {
	var vehicle entities.Vehicle
	err := repo.Collection.FindOneAndUpdate(
		repo.Context,
		bson.M{"_id": id, "status": entities.StatusActive},
		bson.M{"$set": bson.M{"status": entities.StatusInactive, "updatedAt": time.Now().UTC()}},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&vehicle)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &vehicle, nil
}

// FindLatestByPlate หารถล่าสุดตามทะเบียน (province ว่าง = ทุกจังหวัด)
func (repo *vehiclesRepository) FindLatestByPlate(plateNormalized, province, status string) (*entities.Vehicle, error) {
	filter := bson.M{"plateNormalized": plateNormalized, "status": status}
	if province != "" {
		filter["province"] = province
	}
	return repo.findOne(filter, options.FindOne().SetSort(bson.D{{Key: "updatedAt", Value: -1}}))
}

func (repo *vehiclesRepository) find(query bson.M, opts *options.FindOptions) ([]entities.Vehicle, error) {
	opts.SetSort(bson.D{{Key: "createdAt", Value: -1}})
	cursor, err := repo.Collection.Find(repo.Context, query, opts)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(repo.Context)

	vehicles := []entities.Vehicle{}
	if err := cursor.All(repo.Context, &vehicles); err != nil {
		return nil, err
	}
	if vehicles == nil {
		vehicles = []entities.Vehicle{} // ให้ JSON เป็น [] ไม่ใช่ null
	}
	return vehicles, nil
}

func (repo *vehiclesRepository) findOne(filter bson.M, opts *options.FindOneOptions) (*entities.Vehicle, error) {
	var vehicle entities.Vehicle
	err := repo.Collection.FindOne(repo.Context, filter, opts).Decode(&vehicle)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &vehicle, nil
}

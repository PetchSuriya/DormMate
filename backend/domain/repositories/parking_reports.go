package repositories

import (
	"context"
	"errors"
	"os"
	"time"

	. "dormmate-backend/domain/datasources"
	"dormmate-backend/domain/entities"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type IParkingReportsRepository interface {
	Insert(report *entities.ParkingReport) error
	FindByID(id primitive.ObjectID) (*entities.ParkingReport, error)
	List(status string, page, limit int64) ([]entities.ParkingReport, int64, error)
	Resolve(id primitive.ObjectID, adminNote *string) (*entities.ParkingReport, error)
}

type parkingReportsRepository struct {
	Context    context.Context
	Collection *mongo.Collection
}

func NewParkingReportsRepository(db *MongoDB) IParkingReportsRepository {
	return &parkingReportsRepository{
		Context:    db.Context,
		Collection: db.MongoDB.Database(os.Getenv("DATABASE_NAME")).Collection("parking_reports"),
	}
}

func (repo *parkingReportsRepository) Insert(report *entities.ParkingReport) error {
	result, err := repo.Collection.InsertOne(repo.Context, report)
	if err != nil {
		return err
	}
	report.ID = result.InsertedID.(primitive.ObjectID)
	return nil
}

func (repo *parkingReportsRepository) FindByID(id primitive.ObjectID) (*entities.ParkingReport, error) {
	var report entities.ParkingReport
	err := repo.Collection.FindOne(repo.Context, bson.M{"_id": id}).Decode(&report)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &report, nil
}

// List คืนรายการแจ้ง (ใหม่ → เก่า) status ว่าง = ทั้งหมด
func (repo *parkingReportsRepository) List(status string, page, limit int64) ([]entities.ParkingReport, int64, error) {
	query := bson.M{}
	if status != "" {
		query["status"] = status
	}

	total, err := repo.Collection.CountDocuments(repo.Context, query)
	if err != nil {
		return nil, 0, err
	}

	opts := options.Find().
		SetSort(bson.D{{Key: "createdAt", Value: -1}}).
		SetSkip((page - 1) * limit).
		SetLimit(limit)
	cursor, err := repo.Collection.Find(repo.Context, query, opts)
	if err != nil {
		return nil, 0, err
	}
	defer cursor.Close(repo.Context)

	reports := []entities.ParkingReport{}
	if err := cursor.All(repo.Context, &reports); err != nil {
		return nil, 0, err
	}
	if reports == nil {
		reports = []entities.ParkingReport{}
	}
	return reports, total, nil
}

// Resolve เปลี่ยน open → resolved (ไม่ใช่ open = ไม่พบ)
func (repo *parkingReportsRepository) Resolve(id primitive.ObjectID, adminNote *string) (*entities.ParkingReport, error) {
	set := bson.M{"status": entities.ReportResolved, "updatedAt": time.Now().UTC()}
	if adminNote != nil {
		set["adminNote"] = *adminNote
	}

	var report entities.ParkingReport
	err := repo.Collection.FindOneAndUpdate(
		repo.Context,
		bson.M{"_id": id, "status": entities.ReportOpen},
		bson.M{"$set": set},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&report)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &report, nil
}

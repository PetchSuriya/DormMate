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

type RepairFilter struct {
	UserID   *primitive.ObjectID // nil = ทุกคน (admin)
	Status   string
	Category string
}

func (f RepairFilter) toBSON() bson.M {
	filter := bson.M{}
	if f.UserID != nil {
		filter["userId"] = *f.UserID
	}
	if f.Status != "" {
		filter["status"] = f.Status
	}
	if f.Category != "" {
		filter["category"] = f.Category
	}
	return filter
}

type IRepairsRepository interface {
	Insert(repair *entities.Repair) error
	FindByID(id primitive.ObjectID) (*entities.Repair, error)
	List(filter RepairFilter, page, limit int64) ([]entities.Repair, int64, error)
	UpdateStatus(id primitive.ObjectID, status string, adminNote *string) (*entities.Repair, error)
	CountByStatus(filter RepairFilter) (map[string]int64, error)
}

type repairsRepository struct {
	Context    context.Context
	Collection *mongo.Collection
}

func NewRepairsRepository(db *MongoDB) IRepairsRepository {
	return &repairsRepository{
		Context:    db.Context,
		Collection: db.MongoDB.Database(os.Getenv("DATABASE_NAME")).Collection("repairs"),
	}
}

func (repo *repairsRepository) Insert(repair *entities.Repair) error {
	result, err := repo.Collection.InsertOne(repo.Context, repair)
	if err != nil {
		return err
	}
	repair.ID = result.InsertedID.(primitive.ObjectID)
	return nil
}

func (repo *repairsRepository) FindByID(id primitive.ObjectID) (*entities.Repair, error) {
	var repair entities.Repair
	err := repo.Collection.FindOne(repo.Context, bson.M{"_id": id}).Decode(&repair)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &repair, nil
}

// List คืนคำร้องหน้าที่ขอ (ใหม่ → เก่า) กับจำนวนทั้งหมดที่ตรงเงื่อนไข
func (repo *repairsRepository) List(filter RepairFilter, page, limit int64) ([]entities.Repair, int64, error) {
	query := filter.toBSON()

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

	repairs := []entities.Repair{}
	if err := cursor.All(repo.Context, &repairs); err != nil {
		return nil, 0, err
	}
	if repairs == nil {
		repairs = []entities.Repair{} // ให้ JSON เป็น [] ไม่ใช่ null
	}
	return repairs, total, nil
}

// UpdateStatus เปลี่ยนสถานะ (และ adminNote ถ้าส่งมา) แล้วคืนคำร้องที่อัปเดตแล้ว
func (repo *repairsRepository) UpdateStatus(id primitive.ObjectID, status string, adminNote *string) (*entities.Repair, error) {
	set := bson.M{"status": status, "updatedAt": time.Now().UTC()}
	if adminNote != nil {
		set["adminNote"] = *adminNote
	}

	var repair entities.Repair
	err := repo.Collection.FindOneAndUpdate(
		repo.Context,
		bson.M{"_id": id},
		bson.M{"$set": set},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&repair)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &repair, nil
}

// CountByStatus นับคำร้องแยกตามสถานะ เช่น {"pending": 4, "done": 5}
func (repo *repairsRepository) CountByStatus(filter RepairFilter) (map[string]int64, error) {
	pipeline := mongo.Pipeline{
		{{Key: "$match", Value: filter.toBSON()}},
		{{Key: "$group", Value: bson.M{"_id": "$status", "count": bson.M{"$sum": 1}}}},
	}

	cursor, err := repo.Collection.Aggregate(repo.Context, pipeline)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(repo.Context)

	var rows []struct {
		Status string `bson:"_id"`
		Count  int64  `bson:"count"`
	}
	if err := cursor.All(repo.Context, &rows); err != nil {
		return nil, err
	}

	counts := map[string]int64{}
	for _, row := range rows {
		counts[row.Status] = row.Count
	}
	return counts, nil
}

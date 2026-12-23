package repositories

import (
	"context"
	"errors"
	"log"
	"os"
	"time"

	. "dormmate-backend/domain/datasources"
	"dormmate-backend/domain/entities"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type usersRepository struct {
	Context    context.Context
	Collection *mongo.Collection
}

var (
	ErrNotFound  = errors.New("not found")
	ErrDuplicate = errors.New("duplicate")
)

type IUsersRepository interface {
	FindUserByEmail(email string) (*entities.User, error)
	FindUserByID(id primitive.ObjectID) (*entities.User, error)
	CreateUser(user *entities.User) error
	ListByRole(role, status string, page, limit int64) ([]entities.User, int64, error)
	UpdateStatus(id primitive.ObjectID, role, status string) (*entities.User, error)
	UpdateProfile(id primitive.ObjectID, name string, phone *string) (*entities.User, error)
}

func NewUsersRepository(db *MongoDB) IUsersRepository {
	repo := &usersRepository{
		Context:    db.Context,
		Collection: db.MongoDB.Database(os.Getenv("DATABASE_NAME")).Collection("users"),
	}

	// ให้ MongoDB กันอีเมลซ้ำเอง (มีอยู่แล้วก็ไม่เป็นไร)
	_, err := repo.Collection.Indexes().CreateOne(repo.Context, mongo.IndexModel{
		Keys:    bson.D{{Key: "email", Value: 1}},
		Options: options.Index().SetUnique(true),
	})
	if err != nil {
		log.Println("cannot create unique index on users.email:", err)
	}
	return repo
}

func (repo *usersRepository) FindUserByEmail(email string) (*entities.User, error) {
	return repo.findOne(bson.M{"email": email})
}

func (repo *usersRepository) FindUserByID(id primitive.ObjectID) (*entities.User, error) {
	return repo.findOne(bson.M{"_id": id})
}

// CreateUser เพิ่ม user ใหม่ แล้วใส่ ID ที่ได้กลับเข้าไปใน user
func (repo *usersRepository) CreateUser(user *entities.User) error {
	res, err := repo.Collection.InsertOne(repo.Context, user)
	if mongo.IsDuplicateKeyError(err) {
		return ErrDuplicate
	}
	if err != nil {
		return err
	}
	user.ID = res.InsertedID.(primitive.ObjectID)
	return nil
}

// ListByRole คืน user ของ role นั้น (ใหม่ → เก่า) กับจำนวนทั้งหมด status ว่าง = ทุกสถานะ
func (repo *usersRepository) ListByRole(role, status string, page, limit int64) ([]entities.User, int64, error) {
	filter := bson.M{"role": role}
	switch status {
	case entities.StatusActive:
		filter["status"] = bson.M{"$ne": entities.StatusInactive} // รวม user เก่าที่ไม่มี field status
	case entities.StatusInactive:
		filter["status"] = entities.StatusInactive
	}

	total, err := repo.Collection.CountDocuments(repo.Context, filter)
	if err != nil {
		return nil, 0, err
	}

	opts := options.Find().
		SetSort(bson.D{{Key: "createdAt", Value: -1}}).
		SetSkip((page - 1) * limit).
		SetLimit(limit)
	cursor, err := repo.Collection.Find(repo.Context, filter, opts)
	if err != nil {
		return nil, 0, err
	}
	defer cursor.Close(repo.Context)

	users := []entities.User{}
	if err := cursor.All(repo.Context, &users); err != nil {
		return nil, 0, err
	}
	for i := range users {
		fillStatus(&users[i])
	}
	return users, total, nil
}

// UpdateStatus เปลี่ยนสถานะบัญชี เฉพาะ user ที่เป็น role นั้น (ไม่ใช่ role นั้น = ไม่พบ)
func (repo *usersRepository) UpdateStatus(id primitive.ObjectID, role, status string) (*entities.User, error) {
	var user entities.User
	err := repo.Collection.FindOneAndUpdate(
		repo.Context,
		bson.M{"_id": id, "role": role},
		bson.M{"$set": bson.M{"status": status, "updatedAt": time.Now().UTC()}},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&user)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (repo *usersRepository) UpdateProfile(id primitive.ObjectID, name string, phone *string) (*entities.User, error) {
	set := bson.M{"name": name, "updatedAt": time.Now().UTC()}
	if phone != nil {
		set["phone"] = *phone
	}

	var user entities.User
	err := repo.Collection.FindOneAndUpdate(
		repo.Context,
		bson.M{"_id": id},
		bson.M{"$set": set},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&user)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	fillStatus(&user)
	return &user, nil
}

// fillStatus user เก่าที่ยังไม่มี field status ให้แสดงเป็น active
func fillStatus(user *entities.User) {
	if user.Status == "" {
		user.Status = entities.StatusActive
	}
}

func (repo *usersRepository) findOne(filter bson.M) (*entities.User, error) {
	var user entities.User
	err := repo.Collection.FindOne(repo.Context, filter).Decode(&user)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	fillStatus(&user)
	return &user, nil
}

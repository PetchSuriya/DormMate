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
	return &user, nil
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
	return &user, nil
}

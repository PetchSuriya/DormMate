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

type usersRepository struct {
	Context    context.Context
	Collection *mongo.Collection
}

var ErrNotFound = errors.New("not found")

type IUsersRepository interface {
	FindUserByEmail(email string) (*entities.User, error)
	FindUserByID(id primitive.ObjectID) (*entities.User, error)
	UpdateProfile(id primitive.ObjectID, name string, phone *string) (*entities.User, error)
}

func NewUsersRepository(db *MongoDB) IUsersRepository {
	return &usersRepository{
		Context:    db.Context,
		Collection: db.MongoDB.Database(os.Getenv("DATABASE_NAME")).Collection("users"),
	}
}

func (repo *usersRepository) FindUserByEmail(email string) (*entities.User, error) {
	return repo.findOne(bson.M{"email": email})
}

func (repo *usersRepository) FindUserByID(id primitive.ObjectID) (*entities.User, error) {
	return repo.findOne(bson.M{"_id": id})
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

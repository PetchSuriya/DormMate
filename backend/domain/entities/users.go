package entities

import (
	"go.mongodb.org/mongo-driver/bson/primitive"
	"time"
)

type UserDataModel struct {
	UserID    string    `json:"user_id" bson:"user_id,omitempty"`
	Username  string    `json:"username" bson:"username,omitempty"`
	Email     string    `json:"email" bson:"email,omitempty"`
	CreatedAt time.Time `json:"created_at" bson:"created_at,omitempty"`
	Ip        string    `json:"ip" bson:"ip,omitempty"`
}

type User struct {
	ID        primitive.ObjectID `json:"id" bson:"_id,omitempty"`
	Name      string             `json:"name" bson:"name,omitempty"`
	Email     string             `json:"email" bson:"email,omitempty"`
	Password string              `json:"-" bson:"password,omitempty"`
	RoomNo    string             `json:"roomNo" bson:"roomNo,omitempty"`
	Phone     string             `json:"phone" bson:"phone,omitempty"`
	Role      string             `json:"role" bson:"role,omitempty"`
	CreatedAt time.Time          `json:"createdAt" bson:"createdAt"`
	UpdatedAt time.Time          `json:"updatedAt" bson:"updatedAt"`
}

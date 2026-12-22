package entities

import (
	"go.mongodb.org/mongo-driver/bson/primitive"
	"time"
)

type User struct {
	ID        primitive.ObjectID `json:"id" bson:"_id,omitempty"`
	Name      string             `json:"name" bson:"name,omitempty"`
	Email     string             `json:"email" bson:"email,omitempty"`
	Password string              `json:"-" bson:"password,omitempty"`
	RoomNo    string             `json:"roomNo" bson:"roomNo,omitempty"`
	Phone     string             `json:"phone" bson:"phone,omitempty"`
	Role      string             `json:"role" bson:"role,omitempty"`
	Status    string             `json:"status" bson:"status,omitempty"` // active / inactive (ไม่มี = active)
	CreatedAt time.Time          `json:"createdAt" bson:"createdAt"`
	UpdatedAt time.Time          `json:"updatedAt" bson:"updatedAt"`
}

// IsActive user เก่าที่ไม่มี field status ถือว่า active
func (u User) IsActive() bool {
	return u.Status != StatusInactive
}

type UserList struct {
	Data       []User     `json:"data"`
	Pagination Pagination `json:"pagination"`
}

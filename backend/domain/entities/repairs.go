package entities

import (
	"go.mongodb.org/mongo-driver/bson/primitive"
	"time"
)

type Repair struct {
	ID           primitive.ObjectID     `json:"id" bson:"_id,omitempty"`
	UserID 		 primitive.ObjectID      `json:"userId" bson:"userId"`
	ResidentName string    				`json:"residentName" bson:"residentName"`
	RoomNo       string    				`json:"roomNo" bson:"roomNo"`
	Category     string    				`json:"category" bson:"category"`
	Title        string    				`json:"title" bson:"title"`
	Detail       string    				`json:"detail" bson:"detail"`
	Status       string    				`json:"status" bson:"status"`
	AdminNote    string    				`json:"adminNote" bson:"adminNote"`
	CreatedAt    time.Time 				`json:"createdAt" bson:"createdAt"`
	UpdatedAt    time.Time 				`json:"updatedAt" bson:"updatedAt"`
}

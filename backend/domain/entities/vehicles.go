package entities

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type Vehicle struct {
	ID              primitive.ObjectID `json:"id" bson:"_id,omitempty"`
	UserID          primitive.ObjectID `json:"userId" bson:"userId"`
	RoomNo          string             `json:"roomNo" bson:"roomNo"`
	Plate           string             `json:"plate" bson:"plate"`
	PlateNormalized string             `json:"-" bson:"plateNormalized"` // ใช้ค้นหา/เช็กซ้ำ ไม่ส่งให้ frontend
	Province        string             `json:"province" bson:"province"`
	Type            string             `json:"type" bson:"type"`
	Brand           string             `json:"brand" bson:"brand"`
	Color           string             `json:"color" bson:"color"`
	SlotNo          *string            `json:"slotNo" bson:"slotNo"` // เผื่ออนาคต ตอนนี้ null
	Status          string             `json:"status" bson:"status"`
	CreatedAt       time.Time          `json:"createdAt" bson:"createdAt"`
	UpdatedAt       time.Time          `json:"updatedAt" bson:"updatedAt"`
}

type VehicleList struct {
	Data       []Vehicle  `json:"data"`
	Pagination Pagination `json:"pagination"`
}

// MyVehicles: GET /vehicles/me
type MyVehicles struct {
	Data  []Vehicle    `json:"data"`
	Quota VehicleQuota `json:"quota"`
}

type VehicleQuota struct {
	Used int64 `json:"used"`
	Max  int64 `json:"max"`
}

// PlateCheck: GET /vehicles/check
// ใช้ struct แยกเพื่อไม่ให้ข้อมูลส่วนตัวของลูกบ้านหลุดไปถึงยาม
type PlateCheck struct {
	Result  string        `json:"result"`
	Vehicle *CheckVehicle `json:"vehicle"`
}

type CheckVehicle struct {
	Plate    string `json:"plate"`
	Province string `json:"province"`
	RoomNo   string `json:"roomNo"`
	Type     string `json:"type"`
	Brand    string `json:"brand"`
	Color    string `json:"color"`
	Status   string `json:"status"`
}

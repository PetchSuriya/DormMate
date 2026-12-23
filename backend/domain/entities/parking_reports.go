package entities

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type ParkingReport struct {
	ID           primitive.ObjectID `json:"id" bson:"_id,omitempty"`
	Plate        string             `json:"plate" bson:"plate"`
	Province     string             `json:"province" bson:"province"`
	RoomNo       string             `json:"roomNo" bson:"roomNo"`           // backend หาเองจากทะเบียน
	CheckResult  string             `json:"checkResult" bson:"checkResult"` // resident / inactive / not_found
	Note         string             `json:"note" bson:"note"`
	ReportedBy   primitive.ObjectID `json:"reportedBy" bson:"reportedBy"`
	ReporterName string             `json:"reporterName" bson:"reporterName"`
	Status       string             `json:"status" bson:"status"`
	AdminNote    string             `json:"adminNote" bson:"adminNote"`
	CreatedAt    time.Time          `json:"createdAt" bson:"createdAt"`
	UpdatedAt    time.Time          `json:"updatedAt" bson:"updatedAt"`
}

type ParkingReportList struct {
	Data       []ParkingReport `json:"data"`
	Pagination Pagination      `json:"pagination"`
}

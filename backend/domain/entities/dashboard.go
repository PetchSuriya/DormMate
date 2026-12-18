package entities

import (
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)


type RepairList struct {
	Data       []Repair   `json:"data"`
	Pagination Pagination `json:"pagination"`
}

type Pagination struct {
	Page       int64 `json:"page"`
	Limit      int64 `json:"limit"`
	Total      int64 `json:"total"`
	TotalPages int64 `json:"totalPages"`
}


type DashboardSummary struct {
	Repairs       RepairCounts   `json:"repairs"`
	RecentRepairs []RecentRepair `json:"recentRepairs"`
}

type RepairCounts struct {
	Total      int64 `json:"total"`
	Pending    int64 `json:"pending"`
	InProgress int64 `json:"inProgress"`
	Done       int64 `json:"done"`
	Cancelled  int64 `json:"cancelled"`
}

type RecentRepair struct {
	ID        primitive.ObjectID `json:"id"`
	RoomNo    string             `json:"roomNo"`
	Title     string             `json:"title"`
	Category  string             `json:"category"`
	Status    string             `json:"status"`
	CreatedAt time.Time          `json:"createdAt"`
}

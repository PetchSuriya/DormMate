package entities

import "go.mongodb.org/mongo-driver/bson/primitive"

type AuthUser struct {
	ID   primitive.ObjectID
	Role string
}

func (u AuthUser) IsAdmin() bool {
	return u.Role == RoleAdmin
}

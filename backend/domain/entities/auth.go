package entities

import "go.mongodb.org/mongo-driver/bson/primitive"

type AuthUser struct {
	ID   primitive.ObjectID
	Role string
}

func (u AuthUser) IsAdmin() bool {
	return u.Role == RoleAdmin
}

// HasRole เช็กว่า role ของ user อยู่ในรายการที่ให้มาหรือไม่
func (u AuthUser) HasRole(roles ...string) bool {
	for _, r := range roles {
		if u.Role == r {
			return true
		}
	}
	return false
}

package middlewares

import (
	"os"
	"time"

	"dormmate-backend/domain/entities"
	"dormmate-backend/src/utils"

	jwtware "github.com/gofiber/contrib/jwt"
	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v5"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// SetJWtHeaderHandler ใส่ไว้หน้า route ที่ต้อง login (🔒 ใน spec)
// ไม่มี token / token ผิด / หมดอายุ → 401
func SetJWtHeaderHandler() fiber.Handler {
	return jwtware.New(jwtware.Config{
		SigningKey: jwtware.SigningKey{
			Key:    []byte(os.Getenv("JWT_SECRET_KEY")),
			JWTAlg: jwtware.HS256,
		},
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			return utils.Error(c, fiber.StatusUnauthorized, "UNAUTHORIZED", "กรุณาเข้าสู่ระบบ")
		},
	})
}

// RequireRole ใส่ต่อจาก SetJWtHeaderHandler ให้เฉพาะ role ที่ระบุเรียกได้ เช่น RequireRole("guard", "admin")
// role อื่น → 403
func RequireRole(roles ...string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		user, ok := GetAuthUser(c)
		if !ok {
			return utils.Error(c, fiber.StatusUnauthorized, "UNAUTHORIZED", "กรุณาเข้าสู่ระบบ")
		}
		if !user.HasRole(roles...) {
			return utils.Error(c, fiber.StatusForbidden, "FORBIDDEN", "ไม่มีสิทธิ์ทำรายการนี้")
		}
		return c.Next()
	}
}

// RequireAdmin สำหรับ route ที่ admin เท่านั้นเรียกได้ (👑 ใน spec)
func RequireAdmin() fiber.Handler {
	return RequireRole(entities.RoleAdmin)
}

// GetAuthUser อ่าน user_id กับ role ออกจาก token ที่ SetJWtHeaderHandler ตรวจแล้ว
func GetAuthUser(c *fiber.Ctx) (entities.AuthUser, bool) {
	token, ok := c.Locals("user").(*jwt.Token)
	if !ok {
		return entities.AuthUser{}, false
	}
	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return entities.AuthUser{}, false
	}

	idText, _ := claims["user_id"].(string)
	role, _ := claims["role"].(string)
	id, err := primitive.ObjectIDFromHex(idText)
	if err != nil || role == "" {
		return entities.AuthUser{}, false
	}
	return entities.AuthUser{ID: id, Role: role}, true
}

func GenerateJWTToken(userID string, role string) (string, error) {
	claims := jwt.MapClaims{
		"user_id": userID,
		"role":    role,
		"exp":     time.Now().Add(24 * time.Hour).Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(os.Getenv("JWT_SECRET_KEY")))
}

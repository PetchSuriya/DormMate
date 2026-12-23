package gateways_test

// Integration tests: ยิง HTTP เข้า route จริง กับ MongoDB จริง (database แยกชื่อ dormmate_test)
// รัน:  go test ./...   (ถ้าเชื่อม MongoDB ไม่ได้ test จะ skip)

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http/httptest"
	"net/url"
	"os"
	"testing"
	"time"

	"dormmate-backend/configuration"
	ds "dormmate-backend/domain/datasources"
	repo "dormmate-backend/domain/repositories"
	gw "dormmate-backend/src/gateways"
	sv "dormmate-backend/src/services"

	"github.com/gofiber/fiber/v2"
	"github.com/joho/godotenv"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
	"golang.org/x/crypto/bcrypt"
)

const testDB = "dormmate_test"

type api struct {
	t   *testing.T
	app *fiber.App
	db  *mongo.Database
}

type resp struct {
	Status int
	Body   map[string]any
}

// newTestApp ล้าง database ทดสอบ สร้าง app ใหม่ และใส่บัญชีทดสอบ 4 role
func newTestApp(t *testing.T) *api {
	t.Helper()
	_ = godotenv.Load("../../.env")
	if os.Getenv("MONGODB_URI") == "" {
		os.Setenv("MONGODB_URI", "mongodb://localhost:27017")
	}
	if os.Getenv("JWT_SECRET_KEY") == "" {
		os.Setenv("JWT_SECRET_KEY", "test-secret")
	}
	os.Setenv("DATABASE_NAME", testDB)

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	client, err := mongo.Connect(ctx, options.Client().ApplyURI(os.Getenv("MONGODB_URI")))
	if err == nil {
		err = client.Ping(ctx, nil)
	}
	if err != nil {
		t.Skip("MongoDB not available, skipping integration tests: ", err)
	}
	db := client.Database(testDB)
	if err := db.Drop(ctx); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { client.Disconnect(context.Background()) })

	mongodb := ds.NewMongoDB(5)
	userRepo := repo.NewUsersRepository(mongodb)
	repairRepo := repo.NewRepairsRepository(mongodb)
	vehicleRepo := repo.NewVehiclesRepository(mongodb)
	reportRepo := repo.NewParkingReportsRepository(mongodb)

	app := fiber.New(configuration.NewFiberConfiguration())
	gw.NewHTTPGateway(app,
		sv.NewUsersService(userRepo),
		sv.NewRepairsService(repairRepo, userRepo),
		sv.NewVehiclesService(vehicleRepo, userRepo, 2),
		sv.NewParkingReportsService(reportRepo, vehicleRepo, userRepo),
	)

	hash, _ := bcrypt.GenerateFromPassword([]byte("password123"), bcrypt.MinCost)
	now := time.Now().UTC()
	for _, u := range []bson.M{
		{"name": "สมชาย ใจดี", "email": "owner@dormmate.test", "roomNo": "305", "role": "owner"},
		{"name": "สมหญิง รักสะอาด", "email": "tenant@dormmate.test", "roomNo": "412", "role": "tenant"},
		{"name": "นิติบุคคล", "email": "admin@dormmate.test", "roomNo": "admin", "role": "admin"},
		{"name": "สมศักดิ์ เฝ้าดี", "email": "guard@dormmate.test", "role": "guard", "status": "active"},
	} {
		u["password"] = string(hash)
		u["createdAt"] = now
		u["updatedAt"] = now
		if _, err := db.Collection("users").InsertOne(ctx, u); err != nil {
			t.Fatal(err)
		}
	}
	return &api{t: t, app: app, db: db}
}

func (a *api) call(method, path, token string, body any) resp {
	a.t.Helper()
	var reader io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		reader = bytes.NewReader(b)
	}
	req := httptest.NewRequest(method, path, reader)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	res, err := a.app.Test(req, -1)
	if err != nil {
		a.t.Fatal(err)
	}
	defer res.Body.Close()
	out := resp{Status: res.StatusCode, Body: map[string]any{}}
	raw, _ := io.ReadAll(res.Body)
	_ = json.Unmarshal(raw, &out.Body)
	return out
}

func (a *api) login(email string) string {
	a.t.Helper()
	r := a.call("POST", "/api/auth/login", "", map[string]string{"email": email, "password": "password123"})
	if r.Status != 200 {
		a.t.Fatalf("login %s: got %d %v", email, r.Status, r.Body)
	}
	return r.Body["token"].(string)
}

func expect(t *testing.T, r resp, status int, code string) {
	t.Helper()
	if r.Status != status {
		t.Fatalf("want %d, got %d: %v", status, r.Status, r.Body)
	}
	if code != "" {
		errBody, _ := r.Body["error"].(map[string]any)
		if errBody == nil || errBody["code"] != code {
			t.Fatalf("want error code %s, got %v", code, r.Body)
		}
	}
}

func field(r resp, key string) any {
	return r.Body[key]
}

// ---------- Auth / Profile / Repairs (ชุดเดิม) ----------

func TestAuthAndRepairs(t *testing.T) {
	a := newTestApp(t)

	t.Run("login wrong password → 401", func(t *testing.T) {
		r := a.call("POST", "/api/auth/login", "", map[string]string{"email": "owner@dormmate.test", "password": "wrong123"})
		expect(t, r, 401, "INVALID_CREDENTIALS")
	})
	t.Run("login empty → 400", func(t *testing.T) {
		expect(t, a.call("POST", "/api/auth/login", "", map[string]string{}), 400, "VALIDATION_ERROR")
	})
	t.Run("no token → 401", func(t *testing.T) {
		expect(t, a.call("GET", "/api/users/me", "", nil), 401, "UNAUTHORIZED")
	})

	ownerTok := a.login("owner@dormmate.test")
	tenantTok := a.login("tenant@dormmate.test")
	adminTok := a.login("admin@dormmate.test")

	t.Run("old user without status shows active", func(t *testing.T) {
		r := a.call("GET", "/api/users/me", ownerTok, nil)
		expect(t, r, 200, "")
		if field(r, "status") != "active" {
			t.Fatalf("status = %v", field(r, "status"))
		}
	})

	t.Run("register owner → 201, admin role rejected, duplicate → 409", func(t *testing.T) {
		body := map[string]string{"name": "ผู้ใช้ใหม่", "email": "New@Dormmate.test", "password": "password123", "roomNo": "501", "role": "owner"}
		r := a.call("POST", "/api/auth/register", "", body)
		expect(t, r, 201, "")
		user := field(r, "user").(map[string]any)
		if user["role"] != "owner" || user["status"] != "active" || user["email"] != "new@dormmate.test" {
			t.Fatalf("user = %v", user)
		}
		body["role"] = "admin"
		body["email"] = "other@dormmate.test"
		expect(t, a.call("POST", "/api/auth/register", "", body), 400, "VALIDATION_ERROR")
		body["role"] = "guard"
		expect(t, a.call("POST", "/api/auth/register", "", body), 400, "VALIDATION_ERROR")
		body["role"] = "tenant"
		body["email"] = "new@dormmate.test"
		expect(t, a.call("POST", "/api/auth/register", "", body), 409, "EMAIL_EXISTS")
	})

	var repairID string
	t.Run("owner creates repair → 201", func(t *testing.T) {
		r := a.call("POST", "/api/repairs", ownerTok, map[string]string{"category": "plumbing", "title": "น้ำรั่ว", "detail": "ก๊อกน้ำรั่วในห้องน้ำ"})
		expect(t, r, 201, "")
		repairID = field(r, "id").(string)
		if field(r, "roomNo") != "305" {
			t.Fatalf("roomNo = %v", field(r, "roomNo"))
		}
	})
	t.Run("admin cannot create repair → 403", func(t *testing.T) {
		r := a.call("POST", "/api/repairs", adminTok, map[string]string{"category": "plumbing", "title": "น้ำรั่ว", "detail": "ก๊อกน้ำรั่ว"})
		expect(t, r, 403, "FORBIDDEN")
	})
	t.Run("tenant cannot see owner's repair → 403", func(t *testing.T) {
		expect(t, a.call("GET", "/api/repairs/"+repairID, tenantTok, nil), 403, "FORBIDDEN")
	})
	t.Run("invalid repair id → 404", func(t *testing.T) {
		expect(t, a.call("GET", "/api/repairs/1", ownerTok, nil), 404, "NOT_FOUND")
	})
	t.Run("owner cannot change status → 403", func(t *testing.T) {
		expect(t, a.call("PATCH", "/api/repairs/"+repairID+"/status", ownerTok, map[string]string{"status": "in_progress"}), 403, "FORBIDDEN")
	})
	t.Run("admin pending → done is not allowed → 400", func(t *testing.T) {
		expect(t, a.call("PATCH", "/api/repairs/"+repairID+"/status", adminTok, map[string]string{"status": "done"}), 400, "VALIDATION_ERROR")
	})
	t.Run("admin pending → in_progress → 200", func(t *testing.T) {
		r := a.call("PATCH", "/api/repairs/"+repairID+"/status", adminTok, map[string]string{"status": "in_progress", "adminNote": "ช่างเข้าพรุ่งนี้"})
		expect(t, r, 200, "")
	})
	t.Run("owner cannot cancel in_progress → 400", func(t *testing.T) {
		expect(t, a.call("DELETE", "/api/repairs/"+repairID, ownerTok, nil), 400, "VALIDATION_ERROR")
	})
	t.Run("list and dashboard", func(t *testing.T) {
		r := a.call("GET", "/api/repairs?status=in_progress", ownerTok, nil)
		expect(t, r, 200, "")
		if n := len(field(r, "data").([]any)); n != 1 {
			t.Fatalf("owner sees %d repairs", n)
		}
		r = a.call("GET", "/api/repairs", tenantTok, nil)
		if n := len(field(r, "data").([]any)); n != 0 {
			t.Fatalf("tenant sees %d repairs", n)
		}
		expect(t, a.call("GET", "/api/dashboard/summary", adminTok, nil), 200, "")
	})
}

// ---------- Guard role / account status ----------

func TestGuardRoleAndAccountStatus(t *testing.T) {
	a := newTestApp(t)
	adminTok := a.login("admin@dormmate.test")

	var guardTok string
	t.Run("guard login → role guard", func(t *testing.T) {
		r := a.call("POST", "/api/auth/login", "", map[string]string{"email": "guard@dormmate.test", "password": "password123"})
		expect(t, r, 200, "")
		if field(r, "user").(map[string]any)["role"] != "guard" {
			t.Fatalf("user = %v", field(r, "user"))
		}
		guardTok = field(r, "token").(string)
	})

	t.Run("guard blocked from repairs and dashboard → 403", func(t *testing.T) {
		expect(t, a.call("GET", "/api/repairs", guardTok, nil), 403, "FORBIDDEN")
		expect(t, a.call("POST", "/api/repairs", guardTok, map[string]string{"category": "other", "title": "ทดสอบ", "detail": "ทดสอบระบบ"}), 403, "FORBIDDEN")
		expect(t, a.call("GET", "/api/dashboard/summary", guardTok, nil), 403, "FORBIDDEN")
	})

	t.Run("guard can use /users/me → 200", func(t *testing.T) {
		expect(t, a.call("GET", "/api/users/me", guardTok, nil), 200, "")
	})

	t.Run("non-admin cannot manage guards → 403", func(t *testing.T) {
		expect(t, a.call("GET", "/api/admin/guards", guardTok, nil), 403, "FORBIDDEN")
	})

	var newGuardID string
	t.Run("admin creates guard → 201, duplicate → 409", func(t *testing.T) {
		body := map[string]string{"name": "ยามใหม่ ขยันดี", "email": "guard2@dormmate.test", "password": "password123", "phone": "0811111111"}
		r := a.call("POST", "/api/admin/guards", adminTok, body)
		expect(t, r, 201, "")
		if field(r, "role") != "guard" || field(r, "status") != "active" || field(r, "roomNo") != "" {
			t.Fatalf("guard = %v", r.Body)
		}
		if _, leaked := r.Body["password"]; leaked {
			t.Fatal("password returned")
		}
		newGuardID = field(r, "id").(string)
		expect(t, a.call("POST", "/api/admin/guards", adminTok, body), 409, "EMAIL_EXISTS")
	})

	t.Run("admin lists guards", func(t *testing.T) {
		r := a.call("GET", "/api/admin/guards", adminTok, nil)
		expect(t, r, 200, "")
		if n := len(field(r, "data").([]any)); n != 2 {
			t.Fatalf("got %d guards", n)
		}
	})

	t.Run("disable guard → login 403, old token 403", func(t *testing.T) {
		g2Tok := a.login("guard2@dormmate.test")
		r := a.call("PATCH", "/api/admin/guards/"+newGuardID+"/status", adminTok, map[string]string{"status": "inactive"})
		expect(t, r, 200, "")
		if field(r, "status") != "inactive" {
			t.Fatalf("status = %v", field(r, "status"))
		}

		r = a.call("POST", "/api/auth/login", "", map[string]string{"email": "guard2@dormmate.test", "password": "password123"})
		expect(t, r, 403, "ACCOUNT_DISABLED")
		expect(t, a.call("GET", "/api/users/me", g2Tok, nil), 403, "ACCOUNT_DISABLED")

		r = a.call("GET", "/api/admin/guards?status=inactive", adminTok, nil)
		if n := len(field(r, "data").([]any)); n != 1 {
			t.Fatalf("got %d inactive guards", n)
		}

		expect(t, a.call("PATCH", "/api/admin/guards/"+newGuardID+"/status", adminTok, map[string]string{"status": "active"}), 200, "")
		expect(t, a.call("GET", "/api/users/me", g2Tok, nil), 200, "")
	})

	t.Run("guard status endpoint on owner id → 404", func(t *testing.T) {
		me := a.call("GET", "/api/users/me", a.login("owner@dormmate.test"), nil)
		ownerID := field(me, "id").(string)
		expect(t, a.call("PATCH", "/api/admin/guards/"+ownerID+"/status", adminTok, map[string]string{"status": "inactive"}), 404, "NOT_FOUND")
	})

	t.Run("bad status value → 400", func(t *testing.T) {
		expect(t, a.call("PATCH", "/api/admin/guards/"+newGuardID+"/status", adminTok, map[string]string{"status": "banned"}), 400, "VALIDATION_ERROR")
	})
}

// ---------- Vehicles ----------

func TestVehicles(t *testing.T) {
	a := newTestApp(t)
	ownerTok := a.login("owner@dormmate.test")
	tenantTok := a.login("tenant@dormmate.test")
	adminTok := a.login("admin@dormmate.test")
	guardTok := a.login("guard@dormmate.test")

	car := func(plate string) map[string]string {
		return map[string]string{"plate": plate, "province": "เชียงราย", "type": "car", "brand": "Toyota", "color": "ขาว", "roomNo": "999"}
	}

	var firstID string
	t.Run("owner registers car → 201 with own roomNo", func(t *testing.T) {
		r := a.call("POST", "/api/vehicles", ownerTok, car("กข 1234"))
		expect(t, r, 201, "")
		if field(r, "roomNo") != "305" || field(r, "status") != "active" || field(r, "slotNo") != nil {
			t.Fatalf("vehicle = %v", r.Body)
		}
		if _, ok := r.Body["plateNormalized"]; ok {
			t.Fatal("plateNormalized should not be returned")
		}
		firstID = field(r, "id").(string)
	})

	t.Run("validation → 400", func(t *testing.T) {
		expect(t, a.call("POST", "/api/vehicles", ownerTok, map[string]string{"plate": "กข 1", "province": "เชียงราย", "type": "truck"}), 400, "VALIDATION_ERROR")
		expect(t, a.call("POST", "/api/vehicles", ownerTok, map[string]string{"plate": "ก", "province": "เชียงราย", "type": "car"}), 400, "VALIDATION_ERROR")
	})

	t.Run("same plate with dash → 409 PLATE_EXISTS", func(t *testing.T) {
		expect(t, a.call("POST", "/api/vehicles", tenantTok, car("กข-1234")), 409, "PLATE_EXISTS")
	})

	t.Run("same plate other province is allowed", func(t *testing.T) {
		body := car("กข 1234")
		body["province"] = "กรุงเทพมหานคร"
		expect(t, a.call("POST", "/api/vehicles", tenantTok, body), 201, "")
	})

	t.Run("second car ok, third → 409 VEHICLE_QUOTA_EXCEEDED", func(t *testing.T) {
		body := car("1กค 5678")
		body["type"] = "motorcycle"
		expect(t, a.call("POST", "/api/vehicles", ownerTok, body), 201, "")
		r := a.call("POST", "/api/vehicles", ownerTok, car("ขค 9999"))
		expect(t, r, 409, "VEHICLE_QUOTA_EXCEEDED")
		if msg := r.Body["error"].(map[string]any)["message"]; msg != "ห้องนี้ลงทะเบียนรถครบ 2 คันแล้ว" {
			t.Fatalf("message = %v", msg)
		}
	})

	t.Run("vehicles/me shows quota", func(t *testing.T) {
		r := a.call("GET", "/api/vehicles/me", ownerTok, nil)
		expect(t, r, 200, "")
		quota := field(r, "quota").(map[string]any)
		if quota["used"] != float64(2) || quota["max"] != float64(2) {
			t.Fatalf("quota = %v", quota)
		}
		if n := len(field(r, "data").([]any)); n != 2 {
			t.Fatalf("got %d vehicles", n)
		}
	})

	t.Run("tenant of 412 cannot cancel car of 305 → 403", func(t *testing.T) {
		expect(t, a.call("DELETE", "/api/vehicles/"+firstID, tenantTok, nil), 403, "FORBIDDEN")
	})
	t.Run("bad id → 404", func(t *testing.T) {
		expect(t, a.call("DELETE", "/api/vehicles/xyz", ownerTok, nil), 404, "NOT_FOUND")
	})

	t.Run("cancel → 200, cancel again → 400, re-register same plate → 201", func(t *testing.T) {
		r := a.call("DELETE", "/api/vehicles/"+firstID, ownerTok, nil)
		expect(t, r, 200, "")
		if field(r, "status") != "inactive" {
			t.Fatalf("status = %v", field(r, "status"))
		}
		expect(t, a.call("DELETE", "/api/vehicles/"+firstID, ownerTok, nil), 400, "VALIDATION_ERROR")

		r = a.call("GET", "/api/vehicles/me", ownerTok, nil)
		if used := field(r, "quota").(map[string]any)["used"]; used != float64(1) {
			t.Fatalf("used = %v", used)
		}
		expect(t, a.call("POST", "/api/vehicles", ownerTok, car("กข1234")), 201, "")
	})

	t.Run("vehicles/me status filter", func(t *testing.T) {
		r := a.call("GET", "/api/vehicles/me?status=inactive", ownerTok, nil)
		if n := len(field(r, "data").([]any)); n != 1 {
			t.Fatalf("got %d inactive", n)
		}
	})

	t.Run("admin lists all, filters and searches plate", func(t *testing.T) {
		r := a.call("GET", "/api/vehicles", adminTok, nil)
		expect(t, r, 200, "")
		if total := field(r, "pagination").(map[string]any)["total"]; total != float64(4) {
			t.Fatalf("total = %v", total)
		}
		r = a.call("GET", "/api/vehicles?roomNo=305&status=active&plate="+url.QueryEscape("ข-12"), adminTok, nil)
		if n := len(field(r, "data").([]any)); n != 1 {
			t.Fatalf("search got %d", n)
		}
		expect(t, a.call("GET", "/api/vehicles", ownerTok, nil), 403, "FORBIDDEN")
	})

	t.Run("roles on vehicle endpoints", func(t *testing.T) {
		expect(t, a.call("POST", "/api/vehicles", guardTok, car("zz 1111")), 403, "FORBIDDEN")
		expect(t, a.call("POST", "/api/vehicles", adminTok, car("zz 1111")), 403, "FORBIDDEN")
		expect(t, a.call("GET", "/api/vehicles/me", guardTok, nil), 403, "FORBIDDEN")
	})

	t.Run("admin can cancel any car", func(t *testing.T) {
		r := a.call("GET", "/api/vehicles/me?status=active", tenantTok, nil)
		id := field(r, "data").([]any)[0].(map[string]any)["id"].(string)
		expect(t, a.call("DELETE", "/api/vehicles/"+id, adminTok, nil), 200, "")
	})
}

// ---------- Plate check + Parking reports ----------

func TestPlateCheckAndParkingReports(t *testing.T) {
	a := newTestApp(t)
	ownerTok := a.login("owner@dormmate.test")
	tenantTok := a.login("tenant@dormmate.test")
	adminTok := a.login("admin@dormmate.test")
	guardTok := a.login("guard@dormmate.test")

	a.call("POST", "/api/vehicles", ownerTok, map[string]string{"plate": "กข 1234", "province": "เชียงราย", "type": "car", "brand": "Toyota", "color": "ขาว"})
	r := a.call("POST", "/api/vehicles", ownerTok, map[string]string{"plate": "ขค 9999", "province": "เชียงราย", "type": "car"})
	a.call("DELETE", "/api/vehicles/"+field(r, "id").(string), ownerTok, nil)

	check := func(tok, plate, province string) resp {
		q := url.Values{"plate": {plate}}
		if province != "" {
			q.Set("province", province)
		}
		return a.call("GET", "/api/vehicles/check?"+q.Encode(), tok, nil)
	}

	t.Run("resident", func(t *testing.T) {
		r := check(guardTok, "กข-1234", "เชียงราย")
		expect(t, r, 200, "")
		if field(r, "result") != "resident" {
			t.Fatalf("result = %v", field(r, "result"))
		}
		v := field(r, "vehicle").(map[string]any)
		if v["roomNo"] != "305" || v["status"] != "active" {
			t.Fatalf("vehicle = %v", v)
		}
		for _, k := range []string{"id", "userId", "name", "email", "phone", "residentName", "plateNormalized"} {
			if _, leaked := v[k]; leaked {
				t.Fatalf("check response leaks %q: %v", k, v)
			}
		}
		allowed := map[string]bool{"plate": true, "province": true, "roomNo": true, "type": true, "brand": true, "color": true, "status": true}
		for k := range v {
			if !allowed[k] {
				t.Fatalf("unexpected field %q", k)
			}
		}
	})
	t.Run("resident without province", func(t *testing.T) {
		if res := field(check(guardTok, "กข1234", ""), "result"); res != "resident" {
			t.Fatalf("result = %v", res)
		}
	})
	t.Run("inactive", func(t *testing.T) {
		r := check(guardTok, "ขค 9999", "เชียงราย")
		if field(r, "result") != "inactive" || field(r, "vehicle").(map[string]any)["status"] != "inactive" {
			t.Fatalf("got %v", r.Body)
		}
	})
	t.Run("not_found", func(t *testing.T) {
		r := check(adminTok, "ฮฮ 0000", "")
		expect(t, r, 200, "")
		if field(r, "result") != "not_found" || field(r, "vehicle") != nil {
			t.Fatalf("got %v", r.Body)
		}
	})
	t.Run("wrong province → not_found", func(t *testing.T) {
		if res := field(check(guardTok, "กข 1234", "ภูเก็ต"), "result"); res != "not_found" {
			t.Fatalf("result = %v", res)
		}
	})
	t.Run("missing plate → 400", func(t *testing.T) {
		expect(t, a.call("GET", "/api/vehicles/check", guardTok, nil), 400, "VALIDATION_ERROR")
	})
	t.Run("owner/tenant cannot check → 403", func(t *testing.T) {
		expect(t, check(ownerTok, "กข 1234", ""), 403, "FORBIDDEN")
		expect(t, check(tenantTok, "กข 1234", ""), 403, "FORBIDDEN")
	})

	var reportID string
	t.Run("guard reports → 201 with roomNo filled", func(t *testing.T) {
		r := a.call("POST", "/api/parking-reports", guardTok, map[string]string{"plate": "กข 1234", "province": "เชียงราย", "note": "จอดขวางทางออกลานจอด B", "roomNo": "999"})
		expect(t, r, 201, "")
		if field(r, "roomNo") != "305" || field(r, "checkResult") != "resident" || field(r, "status") != "open" || field(r, "reporterName") != "สมศักดิ์ เฝ้าดี" {
			t.Fatalf("report = %v", r.Body)
		}
		reportID = field(r, "id").(string)
	})
	t.Run("report outsider car → not_found, roomNo empty", func(t *testing.T) {
		r := a.call("POST", "/api/parking-reports", guardTok, map[string]string{"plate": "ฮฮ 0000", "note": "รถคนนอกจอดค้างคืน"})
		expect(t, r, 201, "")
		if field(r, "checkResult") != "not_found" || field(r, "roomNo") != "" {
			t.Fatalf("report = %v", r.Body)
		}
	})
	t.Run("report validation and roles", func(t *testing.T) {
		expect(t, a.call("POST", "/api/parking-reports", guardTok, map[string]string{"plate": "กข 1234", "note": "x"}), 400, "VALIDATION_ERROR")
		expect(t, a.call("POST", "/api/parking-reports", ownerTok, map[string]string{"plate": "กข 1234", "note": "จอดขวาง"}), 403, "FORBIDDEN")
		expect(t, a.call("POST", "/api/parking-reports", adminTok, map[string]string{"plate": "กข 1234", "note": "จอดขวาง"}), 403, "FORBIDDEN")
		expect(t, a.call("GET", "/api/parking-reports", guardTok, nil), 403, "FORBIDDEN")
	})
	t.Run("admin lists reports", func(t *testing.T) {
		r := a.call("GET", "/api/parking-reports?status=open", adminTok, nil)
		expect(t, r, 200, "")
		if n := len(field(r, "data").([]any)); n != 2 {
			t.Fatalf("got %d reports", n)
		}
	})
	t.Run("resolve → 200, again → 400, back to open → 400", func(t *testing.T) {
		r := a.call("PATCH", "/api/parking-reports/"+reportID+"/status", adminTok, map[string]string{"status": "resolved", "adminNote": "โทรแจ้งห้อง 305 แล้ว"})
		expect(t, r, 200, "")
		if field(r, "status") != "resolved" || field(r, "adminNote") != "โทรแจ้งห้อง 305 แล้ว" {
			t.Fatalf("report = %v", r.Body)
		}
		expect(t, a.call("PATCH", "/api/parking-reports/"+reportID+"/status", adminTok, map[string]string{"status": "resolved"}), 400, "VALIDATION_ERROR")
		expect(t, a.call("PATCH", "/api/parking-reports/"+reportID+"/status", adminTok, map[string]string{"status": "open"}), 400, "VALIDATION_ERROR")
		expect(t, a.call("PATCH", "/api/parking-reports/000000000000000000000000/status", adminTok, map[string]string{"status": "resolved"}), 404, "NOT_FOUND")
	})
}

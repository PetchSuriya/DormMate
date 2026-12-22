# DormMate API Spec

Backend: Go (Fiber) + MongoDB
Base URL (local): `http://localhost:8080/api`

> **v3.0**
> - เพิ่ม Register: สมัครเองได้ เลือก role `owner` / `tenant` สมัครเสร็จได้ token เลย
> - มี 10 endpoint: Auth 2, Profile 2, Fix Request 5, Dashboard 1

---

## ข้อตกลงทั่วไป

### Format
- ทุก request/response เป็น JSON (`Content-Type: application/json`)
- ชื่อ field ใช้ `camelCase`
- วันที่เวลาใช้ ISO 8601 (UTC) เช่น `"2026-12-15T07:30:00Z"`
- `id` คือ MongoDB ObjectId แบบ string เช่น `"676e1f2a9b1c4a0012ab34cd"`

### Authentication
- Register หรือ Login แล้วได้ `token` (JWT อายุ 24 ชม.)
- Endpoint ที่มี 🔒 ต้องส่ง header:

```
Authorization: Bearer <token>
```

- Frontend เก็บ token ไว้ใน `localStorage` แล้วแนบทุก request
- ได้ `401` → พาไปหน้า login
- Logout = frontend ลบ token เอง (ไม่มี API)

### บัญชีทดสอบ (สร้างด้วย `go run ./cmd/seed`)

| role | email | password | ห้อง |
|---|---|---|---|
| owner | `owner@dormmate.test` | `password123` | 305 |
| tenant | `tenant@dormmate.test` | `password123` | 412 |
| admin | `admin@dormmate.test` | `password123` | admin |

### Roles
| role | ใคร | สิทธิ์ |
|---|---|---|
| `owner` | เจ้าของห้อง | แจ้งซ่อม / ดูและยกเลิกคำร้องของตัวเอง / แก้โปรไฟล์ |
| `tenant` | ผู้เช่า | เหมือน owner |
| `admin` | นิติบุคคล | ดูคำร้องทั้งหมด / เปลี่ยนสถานะ / ยกเลิกได้ทุกคำร้อง |

### Error format (ใช้เหมือนกันทุก endpoint)

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "กรุณากรอกอีเมล"
  }
}
```

| HTTP | code | เมื่อไหร่ |
|---|---|---|
| 400 | `VALIDATION_ERROR` | ข้อมูลไม่ครบ / รูปแบบผิด |
| 401 | `UNAUTHORIZED` | ไม่มี token / token ผิด / หมดอายุ |
| 401 | `INVALID_CREDENTIALS` | อีเมลหรือรหัสผ่านไม่ถูกต้อง |
| 403 | `FORBIDDEN` | ไม่มีสิทธิ์ (เช่น owner/tenant เรียก API ของ admin) |
| 404 | `NOT_FOUND` | ไม่พบข้อมูล |
| 409 | `EMAIL_EXISTS` | สมัครด้วยอีเมลที่มีคนใช้แล้ว |
| 500 | `INTERNAL_ERROR` | server พัง |

`message` เป็นภาษาไทย frontend แสดงได้เลย

---

## Data Models

### User
```json
{
  "id": "676e1f2a9b1c4a0012ab34cd",
  "name": "สมชาย ใจดี",
  "email": "owner@dormmate.test",
  "roomNo": "305",
  "phone": "0812345678",
  "role": "owner",
  "createdAt": "2026-12-15T07:30:00Z",
  "updatedAt": "2026-12-15T07:30:00Z"
}
```
> `password` ไม่ส่งกลับไป frontend (DB เก็บเป็น bcrypt hash)

### Repair
```json
{
  "id": "676e2b3c9b1c4a0012ab35ef",
  "userId": "676e1f2a9b1c4a0012ab34cd",
  "residentName": "สมชาย ใจดี",
  "roomNo": "305",
  "category": "air_conditioner",
  "title": "แอร์ไม่เย็น",
  "detail": "เปิดแอร์แล้วมีแต่ลม ไม่เย็นตั้งแต่เมื่อวาน",
  "status": "pending",
  "adminNote": "",
  "createdAt": "2026-12-15T08:00:00Z",
  "updatedAt": "2026-12-15T08:00:00Z"
}
```

### Enums

**category**
| ค่า | แสดงผล |
|---|---|
| `electrical` | ไฟฟ้า |
| `plumbing` | ประปา |
| `air_conditioner` | แอร์ |
| `furniture` | เฟอร์นิเจอร์ |
| `internet` | อินเทอร์เน็ต |
| `other` | อื่น ๆ |

**status**
| ค่า | แสดงผล | สีแนะนำ |
|---|---|---|
| `pending` | รอดำเนินการ | เหลือง |
| `in_progress` | กำลังซ่อม | ฟ้า |
| `done` | เสร็จแล้ว | เขียว |
| `cancelled` | ยกเลิก | เทา |

ลำดับที่เปลี่ยนได้: `pending → in_progress → done` และ `pending / in_progress → cancelled`
`done` กับ `cancelled` เปลี่ยนต่อไม่ได้ (ส่งมา → `400`)

---

## 1. Auth

### POST `/auth/register` — สมัครสมาชิก

**Request**
```json
{
  "name": "สมศักดิ์ มีสุข",
  "email": "somsak@example.com",
  "password": "password123",
  "roomNo": "501",
  "phone": "0811111111",
  "role": "tenant"
}
```

| field | บังคับ | กฎ |
|---|---|---|
| name | ✅ | 2–100 ตัวอักษร |
| email | ✅ | รูปแบบอีเมล, ห้ามซ้ำ (ไม่สนตัวพิมพ์เล็ก/ใหญ่) |
| password | ✅ | 8–72 ตัวอักษร, มีทั้งตัวอักษรภาษาอังกฤษและตัวเลข |
| roomNo | ✅ | 1–10 ตัวอักษร |
| phone | ❌ | ตัวเลข 9–10 หลัก |
| role | ✅ | `owner` หรือ `tenant` เท่านั้น |

> สมัครเป็น `admin` ไม่ได้ (ส่งมา → `400`) บัญชี admin สร้างจาก DB เท่านั้น

**Response `201 Created`** → หน้าตาเหมือน login (`token` + `user`) frontend เก็บ token แล้วพาไป `/dashboard` ได้เลย

**Errors:** `400 VALIDATION_ERROR`, `409 EMAIL_EXISTS`

---

### POST `/auth/login` — เข้าสู่ระบบ

**Request**
```json
{
  "email": "owner@dormmate.test",
  "password": "password123"
}
```

**Response `200 OK`**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "676e1f2a9b1c4a0012ab34cd",
    "name": "สมชาย ใจดี",
    "email": "owner@dormmate.test",
    "roomNo": "305",
    "phone": "0812345678",
    "role": "owner",
    "createdAt": "2026-12-15T07:30:00Z",
    "updatedAt": "2026-12-15T07:30:00Z"
  }
}
```
> `user.role` เป็น `owner` / `tenant` → ไป `/dashboard` ส่วน `admin` → ไป `/admin`

**Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`

---

## 2. Profile

### GET `/users/me` 🔒 — ดูข้อมูลตัวเอง

**Response `200 OK`** → User object (หน้าตาเหมือน `user` ใน login)

**Errors:** `401 UNAUTHORIZED`

---

### PUT `/users/me` 🔒 — แก้ข้อมูลตัวเอง

แก้ได้แค่ `name`, `phone` (`email`, `roomNo`, `role` แก้ไม่ได้)

**Request**
```json
{
  "name": "สมชาย ใจดีมาก",
  "phone": "0898765432"
}
```

| field | บังคับ | กฎ |
|---|---|---|
| name | ✅ | 2–100 ตัวอักษร |
| phone | ❌ | ตัวเลข 9–10 หลัก |

**Response `200 OK`** → User ที่อัปเดตแล้ว

**Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`

---

## 3. Fix Request (แจ้งซ่อม)

### GET `/repairs` 🔒 — ดูรายการคำร้อง

- `owner` / `tenant` → เห็นเฉพาะของตัวเอง
- `admin` → เห็นทั้งหมด

**Query params (ไม่บังคับ)**
| param | ตัวอย่าง | ความหมาย |
|---|---|---|
| status | `pending` | กรองตามสถานะ |
| category | `plumbing` | กรองตามหมวด |
| page | `1` | หน้าที่ (เริ่ม 1) |
| limit | `20` | จำนวนต่อหน้า (สูงสุด 100) |

ตัวอย่าง: `GET /repairs?status=pending&page=1&limit=20`

**Response `200 OK`** (เรียงใหม่ → เก่า)
```json
{
  "data": [
    {
      "id": "676e2b3c9b1c4a0012ab35ef",
      "userId": "676e1f2a9b1c4a0012ab34cd",
      "residentName": "สมชาย ใจดี",
      "roomNo": "305",
      "category": "air_conditioner",
      "title": "แอร์ไม่เย็น",
      "detail": "เปิดแอร์แล้วมีแต่ลม ไม่เย็นตั้งแต่เมื่อวาน",
      "status": "pending",
      "adminNote": "",
      "createdAt": "2026-12-15T08:00:00Z",
      "updatedAt": "2026-12-15T08:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

---

### POST `/repairs` 🔒 — สร้างคำร้อง (owner / tenant)

`userId`, `residentName`, `roomNo` backend ดึงจาก token เอง ไม่ต้องส่ง

**Request**
```json
{
  "category": "air_conditioner",
  "title": "แอร์ไม่เย็น",
  "detail": "เปิดแอร์แล้วมีแต่ลม ไม่เย็นตั้งแต่เมื่อวาน"
}
```

| field | บังคับ | กฎ |
|---|---|---|
| category | ✅ | ค่าใน enum |
| title | ✅ | 3–100 ตัวอักษร |
| detail | ✅ | 5–1000 ตัวอักษร |

**Response `201 Created`** → Repair ที่สร้าง (`status: "pending"`)

**Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (admin สร้างไม่ได้)

---

### GET `/repairs/:id` 🔒 — ดูคำร้องเดียว

**Response `200 OK`** → Repair object

**Errors:** `403 FORBIDDEN` (owner/tenant ดูของคนอื่น), `404 NOT_FOUND`

---

### PATCH `/repairs/:id/status` 🔒 👑 admin — เปลี่ยนสถานะ

**Request**
```json
{
  "status": "in_progress",
  "adminNote": "ช่างจะเข้าไปดูพรุ่งนี้ 10:00"
}
```

| field | บังคับ | กฎ |
|---|---|---|
| status | ✅ | `in_progress` / `done` / `cancelled` ตามลำดับที่อนุญาต |
| adminNote | ❌ | ไม่เกิน 500 ตัวอักษร |

**Response `200 OK`** → Repair ที่อัปเดตแล้ว

**Errors:** `400 VALIDATION_ERROR` (เช่น `message: "เปลี่ยนสถานะจาก done ไม่ได้"`), `403 FORBIDDEN`, `404 NOT_FOUND`

---

### DELETE `/repairs/:id` 🔒 — ยกเลิกคำร้อง

- `owner` / `tenant` ยกเลิกได้เฉพาะของตัวเอง และต้องยังเป็น `pending`
- `admin` ยกเลิกได้ทุกคำร้องที่ยังไม่ `done`
- ไม่ลบจริง → เปลี่ยน `status` เป็น `cancelled` (soft delete)

**Response `200 OK`** → Repair ที่ `status: "cancelled"`

**Errors:** `400 VALIDATION_ERROR` (`message: "ยกเลิกได้เฉพาะคำร้องที่รอดำเนินการ"`), `403 FORBIDDEN`, `404 NOT_FOUND`

---

## 4. Dashboard

### GET `/dashboard/summary` 🔒 — ตัวเลขหน้าหลัก

- `owner` / `tenant` → นับเฉพาะของตัวเอง
- `admin` → นับทั้งหมด

**Response `200 OK`**
```json
{
  "repairs": {
    "total": 12,
    "pending": 4,
    "inProgress": 3,
    "done": 5,
    "cancelled": 0
  },
  "recentRepairs": [
    {
      "id": "676e2b3c9b1c4a0012ab35ef",
      "roomNo": "305",
      "title": "แอร์ไม่เย็น",
      "category": "air_conditioner",
      "status": "pending",
      "createdAt": "2026-12-15T08:00:00Z"
    }
  ]
}
```
> `recentRepairs` = 5 รายการล่าสุด
> การ์ดพัสดุบน dashboard ใช้ mock data ฝั่ง frontend

---

## สรุป Endpoint (10 ตัว)

| # | Method | Path | 🔒 | ใครเรียกได้ | ใช้ที่หน้า |
|---|---|---|---|---|---|
| 1 | POST | `/auth/register` | | ทุกคน | /register |
| 2 | POST | `/auth/login` | | ทุกคน | /login |
| 3 | GET | `/users/me` | ✅ | ทุกคน | /profile, navbar |
| 4 | PUT | `/users/me` | ✅ | ทุกคน | /profile |
| 5 | GET | `/repairs` | ✅ | ทุกคน* | /repairs, /admin/repairs |
| 6 | POST | `/repairs` | ✅ | owner, tenant | /repairs/new |
| 7 | GET | `/repairs/:id` | ✅ | ทุกคน* | รายละเอียดคำร้อง |
| 8 | PATCH | `/repairs/:id/status` | ✅ | admin | /admin/repairs |
| 9 | DELETE | `/repairs/:id` | ✅ | ทุกคน* | /repairs, /admin/repairs |
| 10 | GET | `/dashboard/summary` | ✅ | ทุกคน* | /dashboard, /admin |

\* owner/tenant เห็นและจัดการเฉพาะของตัวเอง, admin เห็นทั้งหมด

## หน้าเว็บ (8 หน้า)

| หน้า | role |
|---|---|
| `/register` | ทุกคน |
| `/login` | ทุกคน |
| `/dashboard` | owner, tenant |
| `/repairs/new` | owner, tenant |
| `/repairs` | owner, tenant |
| `/profile` | ทุกคน |
| `/admin` | admin |
| `/admin/repairs` | admin |

## เฟสถัดไป (ยังไม่ทำ)
- เปลี่ยนรหัสผ่าน
- AI ช่วยแจ้งซ่อม (`POST /chat` ผ่าน Botnoi Agent)
- ระบบพัสดุ, จองพื้นที่ส่วนกลาง
- สิทธิ์ owner ต่างจาก tenant

## หมายเหตุสำหรับ Frontend
- ระหว่างรอ API จริง ใช้ตัวอย่าง JSON ในไฟล์นี้เป็น mock data ได้เลย
- Backend เปิด CORS ให้ทุก origin (เรียกจาก localhost port ไหนก็ได้)
- Spec เปลี่ยน → อัปเดตไฟล์นี้ใน repo แล้วบอกกันใน chat

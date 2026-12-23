# DormMate API Spec

Backend: Go (Fiber) + MongoDB
Base URL (local): `http://localhost:8080/api`

> **v4.0**
> - เพิ่ม role `guard` (ยาม) + สถานะบัญชี `active` / `inactive`
> - เพิ่มระบบที่จอดรถ (Vehicles) และยามแจ้งนิติบุคคล (Parking Reports)
> - ⚠️ endpoint เดิมบางตัว guard เรียกไม่ได้ (ดูตาราง "สรุป Endpoint")
> - มี 21 endpoint: Auth 2, Profile 2, Fix Request 5, Dashboard 1, Admin Guards 3, Vehicles 5, Parking Reports 3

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
- ได้ `403 ACCOUNT_DISABLED` → บัญชีถูกปิด ลบ token แล้วพาไปหน้า login พร้อมแสดง message
- Logout = frontend ลบ token เอง (ไม่มี API)

### บัญชีทดสอบ (สร้างด้วย `go run ./cmd/seed`)

| role | email | password | ห้อง |
|---|---|---|---|
| owner | `owner@dormmate.test` | `password123` | 305 |
| tenant | `tenant@dormmate.test` | `password123` | 412 |
| admin | `admin@dormmate.test` | `password123` | admin |
| guard | `guard@dormmate.test` | `password123` | - |

รถทดสอบ (seed): `กข 1234` เชียงราย (ห้อง 305, active), `1กค 5678` เชียงราย (ห้อง 412, active), `ขค 9999` เชียงราย (ห้อง 305, **inactive**)

### Roles
| role | ใคร | สิทธิ์ |
|---|---|---|
| `owner` | เจ้าของห้อง | แจ้งซ่อม / ลงทะเบียนรถของห้อง / แก้โปรไฟล์ |
| `tenant` | ผู้เช่า | เหมือน owner |
| `admin` | นิติบุคคล | จัดการคำร้องทั้งหมด / ดูรถทั้งหมด / จัดการบัญชียาม / รับแจ้งจากยาม |
| `guard` | ยาม / รปภ. | **เช็กทะเบียนรถ** และ **แจ้งนิติบุคคล** เท่านั้น + ดู/แก้โปรไฟล์ตัวเอง |

- `owner` / `tenant` สมัครเองได้ (`/auth/register`)
- `guard` สมัครเองไม่ได้ admin สร้างให้ (`/admin/guards`)
- `admin` สร้างจาก DB เท่านั้น

### สถานะบัญชี
- user มี `status`: `active` (ปกติ) / `inactive` (ถูกปิด) ตอนนี้ใช้กับ guard
- บัญชี `inactive` login ไม่ได้ และ token ที่ได้ไปก่อนหน้าก็ใช้ไม่ได้ทันที → `403 ACCOUNT_DISABLED`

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
| 403 | `FORBIDDEN` | ไม่มีสิทธิ์ (เช่น owner/tenant เรียก API ของ admin, guard เรียก API แจ้งซ่อม) |
| 403 | `ACCOUNT_DISABLED` | บัญชีถูกปิด (ตอน login หรือใช้ token เดิม) |
| 404 | `NOT_FOUND` | ไม่พบข้อมูล |
| 409 | `EMAIL_EXISTS` | อีเมลนี้มีคนใช้แล้ว (register / สร้างบัญชียาม) |
| 409 | `VEHICLE_QUOTA_EXCEEDED` | ห้องลงทะเบียนรถครบโควตาแล้ว |
| 409 | `PLATE_EXISTS` | ทะเบียน + จังหวัดซ้ำกับรถที่ใช้งานอยู่ |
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
  "status": "active",
  "createdAt": "2026-12-15T07:30:00Z",
  "updatedAt": "2026-12-15T07:30:00Z"
}
```
> `password` ไม่ส่งกลับไป frontend (DB เก็บเป็น bcrypt hash)
> บัญชี guard ไม่มีห้อง → `roomNo` เป็น `""`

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

**vehicle type**
| ค่า | แสดงผล |
|---|---|
| `car` | รถยนต์ |
| `motorcycle` | มอเตอร์ไซค์ |

**vehicle status / user status**
| ค่า | แสดงผล |
|---|---|
| `active` | ใช้งาน |
| `inactive` | ยกเลิก / ปิดแล้ว |

**parking report status**
| ค่า | แสดงผล |
|---|---|
| `open` | รอนิติจัดการ |
| `resolved` | จัดการแล้ว |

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

> `guard` → ไปหน้า `/guard`

**Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_DISABLED` (message: `"บัญชีนี้ถูกปิดการใช้งาน กรุณาติดต่อนิติบุคคล"`)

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

> `guard` เรียก endpoint ในหัวข้อนี้ไม่ได้ → `403 FORBIDDEN`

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

> `guard` เรียก endpoint ในหัวข้อนี้ไม่ได้ → `403 FORBIDDEN`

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

## 5. Admin: บัญชียาม

### POST `/admin/guards` 🔒 👑 admin — สร้างบัญชียาม

**Request**
```json
{
  "name": "สมศักดิ์ เฝ้าดี",
  "email": "guard2@dormmate.test",
  "password": "password123",
  "phone": "0811111111"
}
```

| field | บังคับ | กฎ |
|---|---|---|
| name | ✅ | 2–100 ตัวอักษร |
| email | ✅ | รูปแบบอีเมล, ห้ามซ้ำ |
| password | ✅ | 8–72 ตัวอักษร, มีทั้งตัวอักษรภาษาอังกฤษและตัวเลข (กฎเดียวกับ register) |
| phone | ❌ | ตัวเลข 9–10 หลัก |

**Response `201 Created`** → User (`role: "guard"`, `status: "active"`, `roomNo: ""`)

**Errors:** `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `409 EMAIL_EXISTS`

---

### GET `/admin/guards` 🔒 👑 admin — รายชื่อยาม

**Query params (ไม่บังคับ):** `status` (`active` / `inactive`), `page`, `limit`

**Response `200 OK`** → `{ "data": [User, ...], "pagination": {...} }` (รูปแบบเดียวกับ `/repairs`, เรียงใหม่ → เก่า)

---

### PATCH `/admin/guards/:id/status` 🔒 👑 admin — เปิด/ปิดบัญชียาม

**Request**
```json
{ "status": "inactive" }
```

**Response `200 OK`** → User ที่อัปเดตแล้ว

**Errors:** `400 VALIDATION_ERROR` (status ไม่ใช่ `active`/`inactive`), `404 NOT_FOUND` (ไม่มี id นี้ หรือ id นี้ไม่ใช่ guard)

> ปิดแล้วยามใช้ token เดิมต่อไม่ได้ทันที (`403 ACCOUNT_DISABLED`)

---

## 6. Vehicles (ที่จอดรถ)

**กติกา**
- จอดช่องไหนก็ได้ แต่ **จำกัดห้องละ 2 คัน** (รถยนต์ + มอเตอร์ไซค์รวมกัน นับเฉพาะ `active`)
- owner กับ tenant ห้องเดียวกันใช้โควตาร่วมกัน และเห็นรถของห้องเดียวกัน
- 1 ทะเบียน + จังหวัด มีรถ `active` ได้คันเดียวในระบบ (`กข 1234` กับ `กข-1234` ถือว่าเป็นทะเบียนเดียวกัน)
- ยกเลิกรถ = เปลี่ยนเป็น `inactive` (ไม่ลบจริง) ยกเลิกแล้วลงทะเบียนทะเบียนเดิมใหม่ได้

### Vehicle
```json
{
  "id": "676f0a1b9b1c4a0012ab3a01",
  "userId": "676e1f2a9b1c4a0012ab34cd",
  "roomNo": "305",
  "plate": "กข 1234",
  "province": "เชียงราย",
  "type": "car",
  "brand": "Toyota",
  "color": "ขาว",
  "slotNo": null,
  "status": "active",
  "createdAt": "2026-12-22T08:00:00Z",
  "updatedAt": "2026-12-22T08:00:00Z"
}
```
> `slotNo` เผื่อช่องจอดประจำห้องในอนาคต ตอนนี้เป็น `null` เสมอ

---

### POST `/vehicles` 🔒 owner, tenant — ลงทะเบียนรถ

`userId`, `roomNo` backend ดึงจาก token เอง ไม่ต้องส่ง

**Request**
```json
{
  "plate": "กข 1234",
  "province": "เชียงราย",
  "type": "car",
  "brand": "Toyota",
  "color": "ขาว"
}
```

| field | บังคับ | กฎ |
|---|---|---|
| plate | ✅ | 2–20 ตัวอักษร |
| province | ✅ | 2–50 ตัวอักษร |
| type | ✅ | `car` / `motorcycle` |
| brand | ❌ | ไม่เกิน 50 ตัวอักษร |
| color | ❌ | ไม่เกิน 30 ตัวอักษร |

**Response `201 Created`** → Vehicle

**Errors:**
- `400 VALIDATION_ERROR`
- `409 VEHICLE_QUOTA_EXCEEDED` → `"ห้องนี้ลงทะเบียนรถครบ 2 คันแล้ว"`
- `409 PLATE_EXISTS` → `"ทะเบียนนี้ถูกลงทะเบียนในระบบแล้ว"`

---

### GET `/vehicles/me` 🔒 owner, tenant — รถของห้องฉัน

**Query params (ไม่บังคับ):** `status` (ไม่ส่ง = ทั้งหมด)

**Response `200 OK`** (เรียงใหม่ → เก่า, ไม่มี pagination)
```json
{
  "data": [ Vehicle, ... ],
  "quota": { "used": 1, "max": 2 }
}
```
> `quota.used` = รถ `active` ของห้อง ใช้แสดง "ใช้ไป 1/2 คัน" และปิดปุ่มเพิ่มรถเมื่อ `used >= max`

---

### DELETE `/vehicles/:id` 🔒 owner, tenant, admin — ยกเลิกรถ

- owner / tenant ยกเลิกได้เฉพาะรถของห้องตัวเอง
- admin ยกเลิกได้ทุกคัน

**Response `200 OK`** → Vehicle ที่ `status: "inactive"`

**Errors:** `400 VALIDATION_ERROR` (`"รถคันนี้ถูกยกเลิกไปแล้ว"`), `403 FORBIDDEN`, `404 NOT_FOUND`

---

### GET `/vehicles` 🔒 👑 admin — รถทั้งหมด

**Query params (ไม่บังคับ)**
| param | ตัวอย่าง | ความหมาย |
|---|---|---|
| roomNo | `305` | กรองตามห้อง |
| status | `active` | กรองตามสถานะ |
| type | `car` | กรองตามประเภท |
| plate | `1234` | ค้นทะเบียนบางส่วน (ไม่สนช่องว่างและ `-`) |
| page / limit | `1` / `20` | สูงสุด 100 |

**Response `200 OK`** → `{ "data": [Vehicle, ...], "pagination": {...} }`

---

### GET `/vehicles/check?plate=...&province=...` 🔒 guard, admin — ยามเช็กทะเบียน

- `plate` บังคับ, `province` ไม่บังคับ (ไม่ส่ง = ค้นจากทะเบียนอย่างเดียว)
- ตัวอย่าง: `GET /vehicles/check?plate=กข1234&province=เชียงราย` (frontend ต้อง encode URL)

**Response `200 OK` ทุกกรณี** ("ไม่พบ" เป็นผลการเช็กปกติ ไม่ใช่ 404)
```json
{
  "result": "resident",
  "vehicle": {
    "plate": "กข 1234",
    "province": "เชียงราย",
    "roomNo": "305",
    "type": "car",
    "brand": "Toyota",
    "color": "ขาว",
    "status": "active"
  }
}
```

| `result` | ความหมาย | `vehicle` | สีแนะนำ |
|---|---|---|---|
| `resident` | รถลูกบ้าน (active) | มีข้อมูล | เขียว |
| `inactive` | เคยลงทะเบียนแต่ยกเลิกแล้ว | มีข้อมูล (คันล่าสุด) | เหลือง |
| `not_found` | ไม่พบในระบบ = รถคนนอก | `null` | แดง |

> 🔒 response นี้ **ไม่มี** ชื่อ / เบอร์ / อีเมล / `userId` / `id` รถ ถ้ายามต้องติดต่อเจ้าของรถ ให้แจ้งนิติผ่าน `POST /parking-reports`

**Errors:** `400 VALIDATION_ERROR` (ไม่ส่ง plate), `403 FORBIDDEN` (owner/tenant)

---

## 7. Parking Reports (ยามแจ้งนิติบุคคล)

### Parking Report
```json
{
  "id": "676f0c2d9b1c4a0012ab3b10",
  "plate": "กข 1234",
  "province": "เชียงราย",
  "roomNo": "305",
  "checkResult": "resident",
  "note": "จอดขวางทางออกลานจอด B",
  "reportedBy": "676f0a009b1c4a0012ab39ff",
  "reporterName": "สมศักดิ์ เฝ้าดี",
  "status": "open",
  "adminNote": "",
  "createdAt": "2026-12-22T09:00:00Z",
  "updatedAt": "2026-12-22T09:00:00Z"
}
```
> `roomNo`, `checkResult` backend หาเองจากทะเบียน (แบบเดียวกับ `/vehicles/check`) ถ้า `checkResult` เป็น `not_found` → `roomNo` เป็น `""`
> ยามไม่กรอก `province` แต่เจอรถในระบบ → backend เติมจังหวัดของรถที่เจอให้

---

### POST `/parking-reports` 🔒 guard — แจ้งนิติ

**Request**
```json
{
  "plate": "กข 1234",
  "province": "เชียงราย",
  "note": "จอดขวางทางออกลานจอด B"
}
```

| field | บังคับ | กฎ |
|---|---|---|
| plate | ✅ | 2–20 ตัวอักษร |
| province | ❌ | ไม่เกิน 50 ตัวอักษร |
| note | ✅ | 3–500 ตัวอักษร |

**Response `201 Created`** → Parking Report (`status: "open"`)

**Errors:** `400 VALIDATION_ERROR`, `403 FORBIDDEN`

---

### GET `/parking-reports` 🔒 👑 admin — รายการแจ้งจากยาม

**Query params (ไม่บังคับ):** `status` (`open` / `resolved`), `page`, `limit`

**Response `200 OK`** → `{ "data": [Parking Report, ...], "pagination": {...} }` (ใหม่ → เก่า)

---

### PATCH `/parking-reports/:id/status` 🔒 👑 admin — ปิดเรื่อง

**Request**
```json
{
  "status": "resolved",
  "adminNote": "โทรแจ้งห้อง 305 แล้ว ย้ายรถเรียบร้อย"
}
```

| field | บังคับ | กฎ |
|---|---|---|
| status | ✅ | `resolved` เท่านั้น (`open → resolved`) |
| adminNote | ❌ | ไม่เกิน 500 ตัวอักษร |

**Response `200 OK`** → Parking Report ที่อัปเดตแล้ว

**Errors:** `400 VALIDATION_ERROR` (เช่น resolved ไปแล้ว), `404 NOT_FOUND`

---

## สรุป Endpoint (21 ตัว)

| # | Method | Path | 🔒 | ใครเรียกได้ | ใช้ที่หน้า |
|---|---|---|---|---|---|
| 1 | POST | `/auth/register` | | ทุกคน | /register |
| 2 | POST | `/auth/login` | | ทุกคน | /login |
| 3 | GET | `/users/me` | ✅ | ทุก role (รวม guard) | /profile, navbar |
| 4 | PUT | `/users/me` | ✅ | ทุก role (รวม guard) | /profile |
| 5 | GET | `/repairs` | ✅ | owner, tenant, admin* | /repairs, /admin/repairs |
| 6 | POST | `/repairs` | ✅ | owner, tenant | /repairs/new |
| 7 | GET | `/repairs/:id` | ✅ | owner, tenant, admin* | รายละเอียดคำร้อง |
| 8 | PATCH | `/repairs/:id/status` | ✅ | admin | /admin/repairs |
| 9 | DELETE | `/repairs/:id` | ✅ | owner, tenant, admin* | /repairs, /admin/repairs |
| 10 | GET | `/dashboard/summary` | ✅ | owner, tenant, admin* | /dashboard, /admin |
| 11 | POST | `/admin/guards` | ✅ | admin | /admin/guards |
| 12 | GET | `/admin/guards` | ✅ | admin | /admin/guards |
| 13 | PATCH | `/admin/guards/:id/status` | ✅ | admin | /admin/guards |
| 14 | POST | `/vehicles` | ✅ | owner, tenant | /vehicles |
| 15 | GET | `/vehicles/me` | ✅ | owner, tenant | /vehicles |
| 16 | DELETE | `/vehicles/:id` | ✅ | owner, tenant*, admin | /vehicles, /admin/vehicles |
| 17 | GET | `/vehicles` | ✅ | admin | /admin/vehicles |
| 18 | GET | `/vehicles/check` | ✅ | guard, admin | /guard |
| 19 | POST | `/parking-reports` | ✅ | guard | /guard |
| 20 | GET | `/parking-reports` | ✅ | admin | /admin/parking-reports |
| 21 | PATCH | `/parking-reports/:id/status` | ✅ | admin | /admin/parking-reports |

\* owner/tenant เห็นและจัดการเฉพาะของตัวเอง (รถ = ของห้องตัวเอง), admin เห็นทั้งหมด
role ที่ไม่อยู่ในช่อง "ใครเรียกได้" → `403 FORBIDDEN`

## หน้าเว็บ (12 หน้า)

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
| `/vehicles` | owner, tenant |
| `/admin/vehicles` | admin |
| `/admin/guards` | admin |
| `/admin/parking-reports` | admin |
| `/guard` | guard (เช็กทะเบียน + แจ้งนิติ) |

## เฟสถัดไป (ยังไม่ทำ)
- เปลี่ยนรหัสผ่าน
- รถแขก / ผู้มาติดต่อ และบันทึกรถเข้า-ออก
- ช่องจอดประจำห้อง (`slotNo`) และตั้งโควตารายห้อง
- แจ้งเตือนถึงห้องโดยตรง (push / LINE)
- ระบบบิลค่าน้ำ / ค่าส่วนกลาง
- AI ช่วยแจ้งซ่อม (`POST /chat` ผ่าน Botnoi Agent)
- ระบบพัสดุ, จองพื้นที่ส่วนกลาง
- สิทธิ์ owner ต่างจาก tenant

## หมายเหตุสำหรับ Frontend
- ระหว่างรอ API จริง ใช้ตัวอย่าง JSON ในไฟล์นี้เป็น mock data ได้เลย
- Backend เปิด CORS ให้ทุก origin (เรียกจาก localhost port ไหนก็ได้)
- Spec เปลี่ยน → อัปเดตไฟล์นี้ใน repo แล้วบอกกันใน chat

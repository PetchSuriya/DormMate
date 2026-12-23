# DormMate frontend

React + TypeScript + Vite

```bash
npm install
npm run dev       # ข้อมูลจำลองทั้งหมด ไม่ต้องมี backend
npm run dev:api   # ต่อ backend จริง ตาม VITE_API_URL ใน .env.api
```

ถ้า backend อยู่ที่อื่น สร้างไฟล์ `.env.api.local` (ไม่ขึ้น git) แล้วใส่ `VITE_API_URL=https://.../api`

บัญชีทดสอบ: `owner@dormmate.test`, `tenant@dormmate.test`, `admin@dormmate.test` รหัส `password123`

## โหมดต่อ backend จริง

| ส่วน | ข้อมูล |
|---|---|
| สมัครสมาชิก (เข้าใช้ได้ทันที ไม่มีขั้นอนุมัติ) ล็อกอิน โปรไฟล์ (ชื่อ/เบอร์) แจ้งซ่อม ตัวเลขแจ้งซ่อมในแดชบอร์ด | backend |
| บิล พัสดุ จองพื้นที่ ข่าวสาร ข้อมูลห้อง กราฟสถิติ แจ้งเตือน | จำลอง (รีเฟรชแล้วกลับค่าเดิม) |
| เปลี่ยนรหัสผ่าน เปลี่ยนอีเมล เปลี่ยนเลขห้อง | ซ่อนไว้ จนกว่า backend จะมี endpoint |

ตอน build ต้องตั้ง `VITE_USE_MOCK` และ `VITE_API_URL` เอง ถ้าไม่ตั้ง จะเรียก `http://localhost:8080/api`

## ตรวจโค้ด

```bash
npm run typecheck
npm run lint
npm run check:mock
```

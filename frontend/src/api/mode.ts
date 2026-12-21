// โหมดข้อมูล: VITE_USE_MOCK=true ใช้ข้อมูลจำลองทั้งหมด, ไม่ใช่ true = 9 endpoint ใน api-spec เรียก backend จริง
// (บิล พัสดุ การจอง ข่าว และทะเบียนห้อง ยังเป็นข้อมูลจำลองทั้งสองโหมด จนกว่า backend จะมี endpoint)
import { users } from './mockData.ts'
import type { User } from './types.ts'

// check:mock รันใน node ไม่มี import.meta.env ให้ถือเป็นโหมดจำลอง
const env = import.meta.env as ImportMetaEnv | undefined
export const USE_MOCK = env ? env.VITE_USE_MOCK === 'true' : true

// บัญชีทดสอบจาก backend มี id คนละตัวกับข้อมูลตัวอย่าง จึงจับคู่ด้วยอีเมล
// โหมดจำลองไม่จับคู่: คนที่ย้ายออกแล้วสมัครใหม่ด้วยอีเมลเดิมต้องไม่ได้ข้อมูลเก่าคืน
const sampleOf = (user: User) => (USE_MOCK ? undefined : users.find((u) => u.email === user.email))
export const isSampleUser = (user: User) => Boolean(sampleOf(user))
export const sampleId = (user: User) => sampleOf(user)?.id ?? user.id

// TODO: เปลี่ยนอีเมลและเปลี่ยนรหัสผ่านยังไม่มีใน api-spec (PUT /users/me แก้ได้แค่ name, phone;
// เปลี่ยนรหัสผ่านอยู่ใน "เฟสถัดไป") — เก็บในหน่วยความจำ รอ backend เพิ่ม endpoint
// shortcut: เปลี่ยนแล้วไม่มีผลกับการ login ของ mock (ยังใช้อีเมล/รหัสเดิม) จนกว่าจะมี endpoint จริง
import type { User } from './types.ts'

const emails: Record<string, string> = {}
const passwords: Record<string, string> = {} // ค่าเริ่มต้นตรงกับ mockData

// อีเมลที่แสดง: ถ้าเคยเปลี่ยนในหน้านี้ใช้ค่าที่เปลี่ยน
export const emailOf = (user: User) => emails[user.id] ?? user.email

export async function changeEmail(user: User, email: string): Promise<string> {
  emails[user.id] = email
  return email
}

export async function changePassword(user: User, current: string, next: string): Promise<void> {
  if ((passwords[user.id] ?? 'password123') !== current) throw new Error('รหัสผ่านปัจจุบันไม่ถูกต้อง')
  passwords[user.id] = next
}

// TODO: เปลี่ยนอีเมลและเปลี่ยนรหัสผ่านยังไม่มีใน api-spec (PUT /users/me แก้ได้แค่ name, phone;
// เปลี่ยนรหัสผ่านอยู่ใน "เฟสถัดไป") — เก็บในหน่วยความจำ รอ backend เพิ่ม endpoint
// shortcut: เปลี่ยนอีเมลแล้วไม่มีผลกับการ login ของ mock (ยังใช้อีเมลเดิม) จนกว่าจะมี endpoint จริง
import { changePasswordInMock } from './mockApi.ts'
import type { User } from './types.ts'

const emails: Record<string, string> = {}

// กฎรหัสผ่านใช้ร่วมกันทั้งหน้าสมัครและหน้าเปลี่ยนรหัส
export const PASSWORD_RULE = 'อย่างน้อย 8 ตัว มีทั้งตัวอักษรและตัวเลข'
export const isStrongPassword = (p: string) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p)

// อีเมลที่แสดง: ถ้าเคยเปลี่ยนในหน้านี้ใช้ค่าที่เปลี่ยน
export const emailOf = (user: User) => emails[user.id] ?? user.email

export async function changeEmail(user: User, email: string): Promise<string> {
  emails[user.id] = email
  return email
}

export async function changePassword(user: User, current: string, next: string): Promise<void> {
  changePasswordInMock(user.id, current, next)
}

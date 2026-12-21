// TODO: api-spec ยังไม่มีสถิติคำร้องย้อนหลัง — ตัวเลขทั้งหมดเป็นข้อมูลสมมติ ไม่ได้นับจากคำร้องจริงในระบบ
// พอ backend มี endpoint ค่อยเปลี่ยนไปเรียกผ่าน request() ใน api.ts
import { localDate } from './format.ts'
import type { Category } from './types.ts'

export interface WeekStat {
  start: string // YYYY-MM-DD
  end: string
  created: number
  done: number
}

export interface RepairStats {
  weeks: WeekStat[] // เก่าไปใหม่ ช่วงละ 7 วัน ช่วงสุดท้ายจบวันนี้
  categories: { category: Category; count: number }[] // 4 สัปดาห์ล่าสุด มากไปน้อย
}

const CREATED = [7, 9, 6, 8, 11, 9, 12, 10]
const DONE = [8, 7, 7, 8, 8, 9, 9, 10]
// ผลรวมต้องเท่ากับคำร้องเข้าใหม่ 4 สัปดาห์ล่าสุดด้านบน (42)
const BY_CATEGORY: [Category, number][] = [
  ['plumbing', 14],
  ['air_conditioner', 11],
  ['electrical', 7],
  ['internet', 4],
  ['furniture', 4],
  ['other', 2],
]

export async function getRepairStats(): Promise<RepairStats> {
  return {
    weeks: CREATED.map((created, i) => {
      const end = (i - CREATED.length + 1) * 7
      return { start: localDate(end - 6), end: localDate(end), created, done: DONE[i] }
    }),
    categories: BY_CATEGORY.map(([category, count]) => ({ category, count })),
  }
}

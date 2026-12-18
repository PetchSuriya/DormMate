// TODO: ข้อมูลห้อง/สัญญาเช่ายังไม่มีใน api-spec — เก็บในหน่วยความจำ (รีเฟรชแล้วหาย)
// เขียนเป็น async เหมือน API จริง พอ backend มี endpoint ค่อยเปลี่ยนไปเรียกผ่าน request() ใน api.ts
import { localDate } from './format.ts'
import type { User } from './types.ts'

export type RoomStatus = 'occupied' | 'vacant'
export type ContractState = 'active' | 'ending' | 'expired'

export interface Contract {
  start: string // YYYY-MM-DD
  end: string
}

export interface Room {
  roomNo: string
  floor: number
  size: number // ตร.ม.
  rent: number // บาท/เดือน
  description: string
  status: RoomStatus
  owner: { name: string; phone: string }
  tenant: { name: string; phone: string; email: string } | null
  contract: Contract | null
}

// เจ้าของห้องแก้ได้เท่านี้ — เลขห้อง ชั้น ขนาด แก้ได้เฉพาะนิติบุคคล
export interface RoomUpdate {
  status: RoomStatus
  rent: number
  contract: Contract | null
  description: string
}

export const ROOM_STATUS_LABEL: Record<RoomStatus, string> = { occupied: 'มีผู้เช่า', vacant: 'ว่าง' }
export const CONTRACT_STATE_LABEL: Record<ContractState, string> = {
  active: 'ยังมีผล',
  ending: 'ใกล้หมดสัญญา',
  expired: 'หมดอายุแล้ว',
}

const DAY = 86_400_000
const ENDING_DAYS = 30 // เหลือไม่เกินนี้ = ใกล้หมด
const dayFromToday = localDate

// วันที่อิงวันนี้ เพื่อให้ตัวอย่างดูสมจริงทุกวัน: 305 สัญญายังมีผล, 412 ใกล้หมด
const rooms: Record<string, Room> = {
  '305': {
    roomNo: '305',
    floor: 3,
    size: 32,
    rent: 9500,
    description: 'ห้องมุม หันทิศเหนือ มีแอร์ 1 เครื่อง เตียง ตู้เสื้อผ้า และเครื่องทำน้ำอุ่น',
    status: 'occupied',
    owner: { name: 'สมชาย ใจดี', phone: '0812345678' },
    tenant: { name: 'มานี มีนา', phone: '0891112233', email: 'manee@example.com' },
    contract: { start: dayFromToday(-120), end: dayFromToday(245) },
  },
  '412': {
    roomNo: '412',
    floor: 4,
    size: 35,
    rent: 12000,
    description: 'ห้องสตูดิโอ ระเบียงวิวสระว่ายน้ำ มีแอร์ 2 เครื่อง และเฟอร์นิเจอร์ครบ',
    status: 'occupied',
    owner: { name: 'วิชัย ทองดี', phone: '0867778899' },
    tenant: { name: 'สมหญิง รักสงบ', phone: '0898765432', email: 'tenant@dormmate.test' },
    contract: { start: dayFromToday(-345), end: dayFromToday(20) },
  },
}

export async function getMyRoom(user: User): Promise<Room> {
  const room = rooms[user.roomNo]
  if (!room) throw new Error('ไม่พบข้อมูลห้องของคุณ')
  return structuredClone(room)
}

export async function updateMyRoom(user: User, body: RoomUpdate): Promise<Room> {
  if (user.role !== 'owner') throw new Error('เฉพาะเจ้าของห้องเท่านั้น')
  const room = rooms[user.roomNo]
  if (!room) throw new Error('ไม่พบข้อมูลห้องของคุณ')
  // shortcut: ตั้งเป็น "ว่าง" แล้วยังเก็บข้อมูลผู้เช่าเดิมไว้ (แค่ไม่แสดง) — backend จริงต้องตัดสินว่าจะลบหรือเก็บประวัติ
  Object.assign(room, body)
  return structuredClone(room)
}

export function contractInfo(c: Contract, now = new Date()) {
  const start = new Date(c.start).getTime()
  const end = new Date(c.end).getTime()
  const daysLeft = Math.ceil((end - now.getTime()) / DAY)
  const progress = Math.min(1, Math.max(0, (now.getTime() - start) / (end - start)))
  const state: ContractState = daysLeft <= 0 ? 'expired' : daysLeft <= ENDING_DAYS ? 'ending' : 'active'
  return { daysLeft, progress, state }
}

export const formatBaht = (n: number) => n.toLocaleString('th-TH') + ' บาท/เดือน'

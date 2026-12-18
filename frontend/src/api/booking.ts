// TODO: การจองพื้นที่ส่วนกลางยังไม่มีใน api-spec — เก็บในหน่วยความจำ (รีเฟรชแล้วหาย)
// เขียนเป็น async เหมือน API จริง พอ backend มี endpoint ค่อยเปลี่ยนไปเรียกผ่าน request() ใน api.ts
import { localDate } from './format.ts'
import type { User } from './types.ts'

export type BookingStatus = 'pending' | 'confirmed' | 'used' | 'rejected' | 'cancelled'

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'รอยืนยัน',
  confirmed: 'ยืนยันแล้ว',
  used: 'ใช้งานแล้ว',
  rejected: 'ไม่อนุมัติ',
  cancelled: 'ยกเลิกแล้ว',
}

export interface Area {
  id: string
  name: string
  floor: number
  capacity: number
  openHour: number
  closeHour: number
  image?: string // รูปพื้นที่ (path ใต้ public/) ไม่มีก็แสดงการ์ดไม่มีรูป
}

export interface Booking {
  id: string
  no: string // BK-0001
  userId: string
  areaId: string
  date: string // YYYY-MM-DD
  startHour: number // ช่วงละ 2 ชม. เริ่มที่ชั่วโมงนี้
  people: number
  note: string
  status: BookingStatus
  rejectReason: string
  createdAt: string
}

export interface CreateBookingBody {
  areaId: string
  date: string
  startHour: number
  people: number
  note: string
}

export const SLOT_HOURS = 2
export const MAX_DAYS_AHEAD = 30

export const AREAS: Area[] = [
  { id: 'meeting', name: 'ห้องประชุม', floor: 2, capacity: 12, openHour: 8, closeHour: 20, image: '/areas/meeting.jpg' },
  { id: 'fitness', name: 'ฟิตเนส', floor: 5, capacity: 10, openHour: 6, closeHour: 22, image: '/areas/fitness.jpg' },
  { id: 'pool', name: 'สระว่ายน้ำ', floor: 6, capacity: 20, openHour: 6, closeHour: 20, image: '/areas/pool.jpg' },
  { id: 'hall', name: 'ห้องอเนกประสงค์', floor: 1, capacity: 40, openHour: 8, closeHour: 22, image: '/areas/hall.jpg' },
]

export const findArea = (id: string) => AREAS.find((a) => a.id === id)
const pad = (h: number) => String(h).padStart(2, '0') + ':00'
export const slotLabel = (startHour: number) => `${pad(startHour)}–${pad(startHour + SLOT_HOURS)}`
export const openLabel = (a: Area) => `${pad(a.openHour)}–${pad(a.closeHour)}`
export const slotStarts = (a: Area) =>
  Array.from({ length: Math.floor((a.closeHour - a.openHour) / SLOT_HOURS) }, (_, i) => a.openHour + i * SLOT_HOURS)

const TENANT_ID = '676e1f2a9b1c4a0012ab34ce'
const OTHER_ID = 'other-resident'

// วันที่อิงวันนี้ ให้ตัวอย่างดูสมจริงทุกวัน; ผู้เช่ามีครบ 5 สถานะ
let seq = 0
const seed = (userId: string, areaId: string, dayOffset: number, startHour: number, status: BookingStatus, extra: Partial<Booking> = {}): Booking => {
  seq += 1
  return {
    id: 'bk' + seq,
    no: 'BK-' + String(seq).padStart(4, '0'),
    userId,
    areaId,
    date: localDate(dayOffset),
    startHour,
    people: 2,
    note: '',
    status,
    rejectReason: '',
    createdAt: new Date(Date.now() + (Math.min(dayOffset, 0) - 3) * 86_400_000).toISOString(), // ส่งคำขอก่อนวันใช้ 3 วัน และไม่อยู่ในอนาคต
    ...extra,
  }
}

const bookings: Booking[] = [
  seed(TENANT_ID, 'fitness', 0, 18, 'confirmed'),
  seed(TENANT_ID, 'meeting', 1, 14, 'pending', { people: 6, note: 'ประชุมกรรมการลูกบ้าน' }),
  seed(TENANT_ID, 'pool', -5, 16, 'used', { people: 3 }),
  seed(TENANT_ID, 'hall', 3, 18, 'rejected', { people: 30, note: 'งานวันเกิด', rejectReason: 'วันนั้นนิติบุคคลใช้ห้องจัดประชุมใหญ่ประจำปี ขออภัยในความไม่สะดวก' }),
  seed(TENANT_ID, 'fitness', -2, 6, 'cancelled'),
  seed(OTHER_ID, 'pool', 0, 8, 'confirmed', { people: 4 }),
]

// ช่วงที่ถูกจองแล้ว = มีการจองที่ยังไม่ยกเลิก/ไม่ถูกปฏิเสธ ในพื้นที่ วัน และเวลาเดียวกัน
const holds = (b: Booking) => b.status === 'pending' || b.status === 'confirmed'

export function takenHours(areaId: string, date: string): Set<number> {
  return new Set(bookings.filter((b) => holds(b) && b.areaId === areaId && b.date === date).map((b) => b.startHour))
}

// ช่วงของวันนี้ที่เริ่มไปแล้วจองไม่ได้
export function isPast(date: string, startHour: number, now = new Date()) {
  return date < localDate(0) || (date === localDate(0) && startHour <= now.getHours())
}

export type SlotState = 'free' | 'taken' | 'past'

// ทุกช่วงของวันนี้พร้อมสถานะ ใช้วาดแถบเวลาบนการ์ดพื้นที่
export function todaySlots(a: Area): { start: number; state: SlotState }[] {
  const today = localDate(0)
  const taken = takenHours(a.id, today)
  return slotStarts(a).map((h) => ({ start: h, state: isPast(today, h) ? 'past' : taken.has(h) ? 'taken' : 'free' }))
}

export async function listMyBookings(user: User): Promise<Booking[]> {
  return structuredClone(bookings.filter((b) => b.userId === user.id)).sort((a, b) =>
    (b.date + pad(b.startHour)).localeCompare(a.date + pad(a.startHour)),
  )
}

export async function getBooking(user: User, id: string): Promise<Booking> {
  const b = bookings.find((x) => x.id === id && x.userId === user.id)
  if (!b) throw new Error('ไม่พบการจองนี้')
  return structuredClone(b)
}

export async function createBooking(user: User, body: CreateBookingBody): Promise<Booking> {
  const area = findArea(body.areaId)
  if (!area) throw new Error('ไม่พบพื้นที่')
  if (body.people < 1 || body.people > area.capacity) throw new Error(`${area.name}รับได้ไม่เกิน ${area.capacity} คน`)
  if (isPast(body.date, body.startHour)) throw new Error('ช่วงเวลานี้ผ่านไปแล้ว')
  if (takenHours(area.id, body.date).has(body.startHour)) throw new Error('ช่วงเวลานี้มีคนจองแล้ว กรุณาเลือกช่วงอื่น')
  seq += 1
  const b: Booking = {
    ...body,
    id: 'bk' + seq,
    no: 'BK-' + String(seq).padStart(4, '0'),
    userId: user.id,
    status: 'pending',
    rejectReason: '',
    createdAt: new Date().toISOString(),
  }
  bookings.push(b)
  return structuredClone(b)
}

export async function cancelBooking(user: User, id: string): Promise<Booking> {
  const b = bookings.find((x) => x.id === id && x.userId === user.id)
  if (!b) throw new Error('ไม่พบการจองนี้')
  if (!holds(b)) throw new Error('ยกเลิกได้เฉพาะการจองที่รอยืนยันหรือยืนยันแล้ว')
  b.status = 'cancelled'
  return structuredClone(b)
}

// TODO: การจองพื้นที่ส่วนกลางยังไม่มีใน api-spec — เก็บในหน่วยความจำ (รีเฟรชแล้วหาย)
// เขียนเป็น async เหมือน API จริง พอ backend มี endpoint ค่อยเปลี่ยนไปเรียกผ่าน request() ใน api.ts
import { formatDate, localDate } from './format.ts'
import { sampleId } from './mode.ts'
import { notify } from './notify.ts'
import type { User } from './types.ts'

export type BookingStatus = 'pending' | 'confirmed' | 'used' | 'rejected' | 'cancelled'

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'รออนุมัติ',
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
  roomNo: string
  residentName: string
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
const OTHER2_ID = 'other-resident-2'
const OTHER3_ID = 'other-resident-3'
const OTHER4_ID = 'other-resident-4'
// ห้องและชื่อของผู้จองในข้อมูลตัวอย่าง ใช้แสดงในฝั่งแอดมิน
const RESIDENT: Record<string, Pick<Booking, 'roomNo' | 'residentName'>> = {
  [TENANT_ID]: { roomNo: '412', residentName: 'สมหญิง รักสะอาด' },
  [OTHER_ID]: { roomNo: '508', residentName: 'ประวิทย์ แสงดี' },
  [OTHER2_ID]: { roomNo: '207', residentName: 'กานดา ศรีสุข' },
  [OTHER3_ID]: { roomNo: '511', residentName: 'ธนพล วงศ์ใหญ่' },
  [OTHER4_ID]: { roomNo: '109', residentName: 'อรอุมา พงษ์ไทย' },
}

// วันที่อิงวันนี้ ให้ตัวอย่างดูสมจริงทุกวัน; ผู้เช่ามีครบ 5 สถานะ
let seq = 0
const seed = (userId: string, areaId: string, dayOffset: number, startHour: number, status: BookingStatus, extra: Partial<Booking> = {}): Booking => {
  seq += 1
  return {
    id: 'bk' + seq,
    no: 'BK-' + String(seq).padStart(4, '0'),
    userId,
    ...RESIDENT[userId],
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
  seed(OTHER_ID, 'hall', 2, 10, 'pending', { people: 25, note: 'ประชุมผู้ถือหุ้นบริษัท' }),
  seed(OTHER2_ID, 'meeting', 1, 10, 'pending', { people: 8, note: 'ติวหนังสือ' }),
  seed(OTHER3_ID, 'meeting', 4, 16, 'confirmed', { people: 8, note: 'ประชุมทีมงาน' }),
  // ชนกับรายการบน (ห้องประชุม วันเดียวกัน 16:00) — ตัวอย่างให้นิติบุคคลเห็นคำเตือนเวลาชน
  seed(OTHER4_ID, 'meeting', 4, 16, 'pending', { people: 4, note: 'ขอใช้โปรเจกเตอร์' }),
  seed(OTHER3_ID, 'pool', 5, 8, 'pending', { people: 3 }),
  seed(OTHER4_ID, 'hall', -10, 18, 'rejected', { people: 12, note: 'งานเลี้ยงสังสรรค์', rejectReason: 'ช่วงเวลานี้นิติบุคคลใช้จัดประชุมลูกบ้าน' }),
]

// บอกผู้จองว่าผ่านหรือไม่ผ่าน
function tellResult(b: Booking, at?: string) {
  const what = `${findArea(b.areaId)?.name} ${formatDate(b.date + 'T00:00')} ${slotLabel(b.startHour)} น.`
  const text = b.status === 'confirmed' ? `อนุมัติการจองแล้ว: ${what}` : `ไม่อนุมัติการจอง ${what} เหตุผล: ${b.rejectReason}`
  notify({ kind: 'booking', text, link: `/bookings/${b.id}`, at, to: (u) => sampleId(u) === b.userId })
}
// แจ้งเตือนตัวอย่าง: นิติบุคคลตอบหลังส่งคำขอ 1 วัน
for (const b of bookings)
  if (b.status === 'confirmed' || b.status === 'rejected') tellResult(b, new Date(Date.parse(b.createdAt) + 86_400_000).toISOString())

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
  return structuredClone(bookings.filter((b) => b.userId === sampleId(user))).sort((a, b) =>
    (b.date + pad(b.startHour)).localeCompare(a.date + pad(a.startHour)),
  )
}

export async function getBooking(user: User, id: string): Promise<Booking> {
  const b = bookings.find((x) => x.id === id && x.userId === sampleId(user))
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
    userId: sampleId(user),
    roomNo: user.roomNo,
    residentName: user.name,
    status: 'pending',
    rejectReason: '',
    createdAt: new Date().toISOString(),
  }
  bookings.push(b)
  return structuredClone(b)
}

export async function cancelBooking(user: User, id: string): Promise<Booking> {
  const b = bookings.find((x) => x.id === id && x.userId === sampleId(user))
  if (!b) throw new Error('ไม่พบการจองนี้')
  if (!holds(b)) throw new Error('ยกเลิกได้เฉพาะการจองที่รออนุมัติหรือยืนยันแล้ว')
  b.status = 'cancelled'
  return structuredClone(b)
}

// ---- ฝั่งแอดมิน ----
// TODO: รอ backend เพิ่ม endpoint การจองสำหรับนิติบุคคล
export const pendingBookingCount = () => bookings.filter((b) => b.status === 'pending').length

export async function listAllBookings(): Promise<Booking[]> {
  return structuredClone(bookings)
}

// การจองที่ยืนยันแล้วซึ่งทับช่วงเวลาของ b (พื้นที่เดียวกัน วันเดียวกัน เวลาซ้อนกัน)
export function findConflict(b: Booking, list: Booking[]): Booking | undefined {
  return list.find(
    (x) =>
      x.id !== b.id &&
      x.status === 'confirmed' &&
      x.areaId === b.areaId &&
      x.date === b.date &&
      x.startHour < b.startHour + SLOT_HOURS &&
      b.startHour < x.startHour + SLOT_HOURS,
  )
}

function pendingById(id: string) {
  const b = bookings.find((x) => x.id === id)
  if (!b) throw new Error('ไม่พบการจองนี้')
  if (b.status !== 'pending') throw new Error(`การจองนี้${BOOKING_STATUS_LABEL[b.status]} เปลี่ยนสถานะจากหน้านี้ไม่ได้`)
  return b
}

export async function approveBooking(id: string): Promise<Booking> {
  const b = pendingById(id)
  const clash = findConflict(b, bookings)
  if (clash) throw new Error(`ช่วงเวลานี้ชนกับ ${clash.no} ที่ยืนยันแล้ว`)
  b.status = 'confirmed'
  tellResult(b)
  return structuredClone(b)
}

export async function rejectBooking(id: string, reason: string): Promise<Booking> {
  const b = pendingById(id)
  if (!reason.trim()) throw new Error('กรุณาใส่เหตุผล')
  b.status = 'rejected'
  b.rejectReason = reason.trim()
  tellResult(b)
  return structuredClone(b)
}

// ย้ายผู้เช่าออก: การจองที่ยังมีผล (รออนุมัติ / ยืนยันแล้ว) ของห้องนี้ถูกยกเลิก คืนจำนวนที่ยกเลิก
export async function cancelActiveBookings(roomNo: string): Promise<number> {
  const active = bookings.filter((b) => b.roomNo === roomNo && holds(b) && b.date >= localDate(0))
  for (const b of active) b.status = 'cancelled'
  return active.length
}

export async function listPendingBookings(): Promise<Booking[]> {
  return structuredClone(bookings.filter((b) => b.status === 'pending')).sort((a, b) =>
    (a.date + pad(a.startHour)).localeCompare(b.date + pad(b.startHour)),
  )
}

// นิติบุคคลเปลี่ยนเลขห้อง: การจองของห้องย้ายไปเลขใหม่
export function renameBookingRoom(oldNo: string, newNo: string) {
  for (const b of bookings) if (b.roomNo === oldNo) b.roomNo = newNo
}

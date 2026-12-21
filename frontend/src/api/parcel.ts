import type { User } from './types.ts'
import { notify } from './notify.ts'
import { findResident } from './residents.ts'
import { canSeeRoomItem } from './room.ts'

// TODO: ยังไม่มีใน api-spec — ข้อมูลตัวอย่างในหน่วยความจำ (รีเฟรชแล้วกลับค่าเดิม) รอ backend เพิ่ม endpoint พัสดุ
export type ParcelStatus = 'waiting' | 'picked'
export const PARCEL_STATUS_LABEL: Record<ParcelStatus, string> = { waiting: 'รอรับ', picked: 'รับแล้ว' }
export const PARCEL_TYPES = ['document', 'small', 'large', 'bag'] as const
export type ParcelType = (typeof PARCEL_TYPES)[number]
export const PARCEL_TYPE_LABEL: Record<ParcelType, string> = { document: 'ซองเอกสาร', small: 'กล่องเล็ก', large: 'กล่องใหญ่', bag: 'ถุงพัสดุ' }
export const CARRIERS = ['Kerry Express', 'Flash Express', 'J&T Express', 'ไปรษณีย์ไทย', 'Shopee Express', 'Lazada Express', 'DHL', 'อื่น ๆ'] as const

export interface Parcel {
  id: string
  roomNo: string
  carrier: string
  type: ParcelType
  tracking: string // ไม่บังคับ — ว่างได้
  arrivedAt: string
  status: ParcelStatus
  pickupCode: string // รหัส 4 หลักที่ใช้แสดงตอนรับ
  pickedAt?: string
  formerTenant?: string // ชื่อผู้เช่าที่ย้ายออกไปแล้ว พัสดุนี้เป็นของคนนั้น
}

const ago = (days: number, hour: number) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  d.setHours(hour, 15, 0, 0)
  return d.toISOString()
}

// ห้อง 412 (ผู้เช่า) มีพัสดุ, ห้อง 305 (เจ้าของ) ไม่มีเลย — ใช้ดูหน้า "ยังไม่มีพัสดุ" แทนสวิตช์ hasParcels
const parcels: Parcel[] = [
  { id: 'p4', roomNo: '412', carrier: 'Kerry Express', type: 'small', tracking: 'KEX1029384756', arrivedAt: ago(0, 9), status: 'waiting', pickupCode: '4821' },
  { id: 'p3', roomNo: '412', carrier: 'ไปรษณีย์ไทย', type: 'document', tracking: 'EF582913746TH', arrivedAt: ago(2, 14), status: 'waiting', pickupCode: '7390' },
  { id: 'p2', roomNo: '412', carrier: 'Flash Express', type: 'bag', tracking: 'TH0147258369A', arrivedAt: ago(6, 11), status: 'picked', pickupCode: '1564', pickedAt: ago(5, 18) },
  { id: 'p1', roomNo: '412', carrier: 'J&T Express', type: 'large', tracking: '820193847561', arrivedAt: ago(12, 10), status: 'picked', pickupCode: '9037', pickedAt: ago(12, 19) },
  // ห้องอื่น ใช้ในฝั่งแอดมิน — p7, p8 ค้างเกิน 14 วัน
  { id: 'p5', roomNo: '508', carrier: 'Shopee Express', type: 'bag', tracking: 'SPXTH0387126549', arrivedAt: ago(1, 16), status: 'waiting', pickupCode: '3318' },
  { id: 'p6', roomNo: '207', carrier: 'Kerry Express', type: 'small', tracking: 'KEX5520394817', arrivedAt: ago(4, 11), status: 'waiting', pickupCode: '6702' },
  { id: 'p7', roomNo: '511', carrier: 'ไปรษณีย์ไทย', type: 'document', tracking: 'EK993028174TH', arrivedAt: ago(16, 10), status: 'waiting', pickupCode: '2245' },
  { id: 'p8', roomNo: '109', carrier: 'Flash Express', type: 'large', tracking: 'TH0729384615B', arrivedAt: ago(21, 13), status: 'waiting', pickupCode: '8091' },
]

const tellArrived = (p: Parcel) =>
  notify({ kind: 'parcel', text: `พัสดุจาก ${p.carrier} มาถึงแล้ว รับได้ที่สำนักงานนิติบุคคล`, link: `/parcels/${p.id}`, at: p.arrivedAt, to: (u) => canSeeRoomItem(u, p) })
parcels.forEach(tellArrived)

export const parcelNo = (p: Parcel) => 'PC-' + p.id.slice(1).padStart(4, '0')

// นับแบบ sync ให้ sidebar กับหน้าแรกใช้ได้ทันที
export const waitingCount = (user: User) => parcels.filter((p) => canSeeRoomItem(user, p) && p.status === 'waiting').length

export async function listMyParcels(user: User) {
  return parcels.filter((p) => canSeeRoomItem(user, p)).map((p) => ({ ...p }))
}

export async function getParcel(user: User, id: string) {
  const p = parcels.find((x) => x.id === id && canSeeRoomItem(user, x))
  if (!p) throw new Error('ไม่พบพัสดุนี้')
  return { ...p }
}

// ในระบบจริงเจ้าหน้าที่กดยืนยันจากฝั่งแอดมิน ลูกบ้านเรียกเองไม่ได้ — ตอนนี้ใช้กับปุ่มจำลองเท่านั้น
export async function simulatePickup(user: User, id: string) {
  const p = parcels.find((x) => x.id === id && canSeeRoomItem(user, x))
  if (!p) throw new Error('ไม่พบพัสดุนี้')
  if (p.status === 'picked') throw new Error('พัสดุนี้รับไปแล้ว')
  p.status = 'picked'
  p.pickedAt = new Date().toISOString()
  return { ...p }
}

// ---- ฝั่งแอดมิน ----
// TODO: รอ backend เพิ่ม endpoint พัสดุสำหรับนิติบุคคล
export const OVERDUE_DAYS = 14
export const daysWaiting = (p: Parcel, now = Date.now()) => Math.floor((now - new Date(p.arrivedAt).getTime()) / 86_400_000)

export async function listAllParcels(): Promise<Parcel[]> {
  return parcels.map((p) => ({ ...p })).sort((a, b) => b.arrivedAt.localeCompare(a.arrivedAt))
}

export interface CreateParcelBody {
  roomNo: string
  carrier: string
  type: ParcelType
  tracking: string
}

let parcelSeq = parcels.length

export async function createParcel(body: CreateParcelBody): Promise<Parcel> {
  if (!findResident(body.roomNo)) throw new Error('ไม่พบห้องนี้ในระบบ')
  if (!(CARRIERS as readonly string[]).includes(body.carrier)) throw new Error('กรุณาเลือกขนส่ง')
  if (!PARCEL_TYPES.includes(body.type)) throw new Error('กรุณาเลือกประเภทพัสดุ')
  parcelSeq += 1
  const p: Parcel = {
    id: 'p' + parcelSeq,
    roomNo: body.roomNo,
    carrier: body.carrier,
    type: body.type,
    tracking: body.tracking.trim(),
    arrivedAt: new Date().toISOString(),
    status: 'waiting',
    // shortcut: สุ่มฝั่งหน้าเว็บเพื่อจำลองเท่านั้น ระบบจริงให้ backend สร้างรหัส
    pickupCode: String(Math.floor(Math.random() * 10_000)).padStart(4, '0'),
  }
  parcels.push(p)
  tellArrived(p)
  return { ...p }
}

// เจ้าหน้าที่ยืนยันการรับ: ต้องตรงกับรหัส 4 หลักที่ลูกบ้านแสดง
export async function confirmPickup(id: string, code: string): Promise<Parcel> {
  const p = parcels.find((x) => x.id === id)
  if (!p) throw new Error('ไม่พบพัสดุนี้')
  if (p.status === 'picked') throw new Error('พัสดุนี้รับไปแล้ว')
  if (code !== p.pickupCode) throw new Error('รหัสไม่ถูกต้อง ให้ลูกบ้านตรวจรหัสในหน้ารายละเอียดพัสดุอีกครั้ง')
  p.status = 'picked'
  p.pickedAt = new Date().toISOString()
  return { ...p }
}

// ย้ายผู้เช่าออก: พัสดุที่มีอยู่ทั้งหมดเป็นของคนเดิม
export function closeTenantParcels(roomNo: string, name: string) {
  for (const p of parcels) if (p.roomNo === roomNo && !p.formerTenant) p.formerTenant = name
}

// นิติบุคคลเปลี่ยนเลขห้อง: พัสดุของห้องย้ายไปเลขใหม่
export function renameParcelRoom(oldNo: string, newNo: string) {
  for (const p of parcels) if (p.roomNo === oldNo) p.roomNo = newNo
}

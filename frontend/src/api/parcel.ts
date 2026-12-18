import type { User } from './types.ts'

// TODO: ยังไม่มีใน api-spec — ข้อมูลตัวอย่างในหน่วยความจำ (รีเฟรชแล้วกลับค่าเดิม) รอ backend เพิ่ม endpoint พัสดุ
export type ParcelStatus = 'waiting' | 'picked'
export const PARCEL_STATUS_LABEL: Record<ParcelStatus, string> = { waiting: 'รอรับ', picked: 'รับแล้ว' }

export interface Parcel {
  id: string
  roomNo: string
  carrier: string
  tracking: string
  arrivedAt: string
  status: ParcelStatus
  pickupCode: string // รหัส 4 หลักที่ใช้แสดงตอนรับ
  pickedAt?: string
}

const ago = (days: number, hour: number) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  d.setHours(hour, 15, 0, 0)
  return d.toISOString()
}

// ห้อง 412 (ผู้เช่า) มีพัสดุ, ห้อง 305 (เจ้าของ) ไม่มีเลย — ใช้ดูหน้า "ยังไม่มีพัสดุ" แทนสวิตช์ hasParcels
const parcels: Parcel[] = [
  { id: 'p4', roomNo: '412', carrier: 'Kerry Express', tracking: 'KEX1029384756', arrivedAt: ago(0, 9), status: 'waiting', pickupCode: '4821' },
  { id: 'p3', roomNo: '412', carrier: 'ไปรษณีย์ไทย', tracking: 'EF582913746TH', arrivedAt: ago(2, 14), status: 'waiting', pickupCode: '7390' },
  { id: 'p2', roomNo: '412', carrier: 'Flash Express', tracking: 'TH0147258369A', arrivedAt: ago(6, 11), status: 'picked', pickupCode: '1564', pickedAt: ago(5, 18) },
  { id: 'p1', roomNo: '412', carrier: 'J&T Express', tracking: '820193847561', arrivedAt: ago(12, 10), status: 'picked', pickupCode: '9037', pickedAt: ago(12, 19) },
]

export const parcelNo = (p: Parcel) => 'PC-' + p.id.slice(1).padStart(4, '0')

// นับแบบ sync ให้ sidebar กับหน้าแรกใช้ได้ทันที
export const waitingCount = (user: User) => parcels.filter((p) => p.roomNo === user.roomNo && p.status === 'waiting').length

export async function listMyParcels(user: User) {
  return parcels.filter((p) => p.roomNo === user.roomNo).map((p) => ({ ...p }))
}

export async function getParcel(user: User, id: string) {
  const p = parcels.find((x) => x.id === id && x.roomNo === user.roomNo)
  if (!p) throw new Error('ไม่พบพัสดุนี้')
  return { ...p }
}

// ในระบบจริงเจ้าหน้าที่กดยืนยันจากฝั่งแอดมิน ลูกบ้านเรียกเองไม่ได้ — ตอนนี้ใช้กับปุ่มจำลองเท่านั้น
export async function simulatePickup(user: User, id: string) {
  const p = parcels.find((x) => x.id === id && x.roomNo === user.roomNo)
  if (!p) throw new Error('ไม่พบพัสดุนี้')
  if (p.status === 'picked') throw new Error('พัสดุนี้รับไปแล้ว')
  p.status = 'picked'
  p.pickedAt = new Date().toISOString()
  return { ...p }
}

// TODO: ข้อมูลห้อง/สัญญาเช่ายังไม่มีใน api-spec — เก็บในหน่วยความจำ (รีเฟรชแล้วหาย)
// เขียนเป็น async เหมือน API จริง พอ backend มี endpoint ค่อยเปลี่ยนไปเรียกผ่าน request() ใน api.ts
// ทะเบียนห้องชุดเดียวของระบบ: หน้าข้อมูลห้องของลูกบ้าน หน้าลูกบ้านของแอดมิน การนับผู้รับข่าว และการเช็กเลขห้อง ใช้ร่วมกัน
import { formatDate, localDate } from './format.ts'
import { disableTenantAccount, renameRoomInMock } from './mockApi.ts'
import { notify } from './notify.ts'
import type { User } from './types.ts'

export type RoomStatus = 'occupied' | 'vacant'
export type ContractState = 'active' | 'ending' | 'expired'

export interface Contract {
  start: string // YYYY-MM-DD
  end: string
}

export interface Person {
  name: string
  phone: string
  email: string
  since: string // YYYY-MM-DD เป็นสมาชิกตั้งแต่
}

export interface Room {
  roomNo: string
  floor: number
  size: number // ตร.ม.
  rent: number // บาท/เดือน
  description: string
  status: RoomStatus // สถานะการปล่อยเช่าที่เจ้าของห้องตั้ง
  owner: (Person & { livesHere: boolean }) | null // null = ยังไม่มีเจ้าของในระบบ
  tenant: Person | null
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
export const ENDING_DAYS = 30 // เหลือไม่เกินนี้ = ใกล้หมด
const dayFromToday = localDate

// อาคาร A: 5 ชั้น ชั้นละ 12 ห้อง (101–112 … 501–512) รวม 60 ห้อง
export const FLOORS = [1, 2, 3, 4, 5]
const ROOMS_PER_FLOOR = 12
export const BUILDING = 'อาคาร A'

// ---- ข้อมูลตัวอย่าง ----
const FIRST = ['กมล', 'จิรา', 'ณัฐพล', 'ดวงใจ', 'ธีรพงษ์', 'นิภา', 'บุญชัย', 'ปรียา', 'พงศกร', 'มาลัย', 'ยุทธนา', 'รัตนา', 'ศักดิ์ชัย', 'สุนีย์', 'อนุชา', 'อัมพร', 'ชลธิชา', 'วีระ', 'เพ็ญศรี', 'ไพโรจน์', 'กิตติ', 'วรรณา', 'เอกชัย']
const LAST = ['ศรีสวัสดิ์', 'บุญมา', 'แก้วใส', 'ทองคำ', 'สุขเจริญ', 'วงศ์สวัสดิ์', 'จันทร์เพ็ญ', 'พรหมมา', 'มั่นคง', 'เรืองศรี', 'ใจงาม']
const VACANT = new Set(['104', '110', '202', '208', '211', '301', '310', '405', '406', '502', '509', '512'])
const NO_OWNER = new Set(['110', '512']) // ห้องที่ยังขายไม่ออก
const SIZES = [28, 30, 32, 35, 45]

const person = (name: string, phone: string, email: string, sinceDays: number): Person => ({ name, phone, email, since: dayFromToday(-sinceDays) })

function generated(roomNo: string, i: number): Room {
  const floor = Math.floor(Number(roomNo) / 100)
  const size = SIZES[i % SIZES.length]
  const room: Room = {
    roomNo, floor, size,
    rent: 6000 + size * 150,
    description: '',
    status: 'vacant',
    owner: NO_OWNER.has(roomNo)
      ? null
      : { ...person(`${FIRST[i % FIRST.length]} ${LAST[i % LAST.length]}`, `081${roomNo.padStart(4, '0')}123`, `owner${roomNo}@example.com`, 400 + i * 9), livesHere: false },
    tenant: null,
    contract: null,
  }
  if (VACANT.has(roomNo) || !room.owner) return room
  // ห้องที่มีผู้อยู่: สลับกันระหว่างเจ้าของอยู่เอง กับปล่อยเช่า (สัญญาเหลือ 100–330 วัน ไม่ใกล้หมด)
  if (i % 2 === 0) room.owner.livesHere = true
  else {
    const j = i + 7
    room.status = 'occupied'
    room.tenant = person(`${FIRST[j % FIRST.length]} ${LAST[j % LAST.length]}`, `089${roomNo.padStart(4, '0')}456`, `tenant${roomNo}@example.com`, 60 + i)
    room.contract = { start: dayFromToday(-60 - i), end: dayFromToday(100 + (i * 37) % 230) }
  }
  return room
}

const rooms: Record<string, Room> = {}
FLOORS.forEach((f, fi) => {
  for (let n = 1; n <= ROOMS_PER_FLOOR; n++) {
    const no = `${f}${String(n).padStart(2, '0')}`
    rooms[no] = generated(no, fi * ROOMS_PER_FLOOR + n)
  }
})

// ห้องที่มีบัญชีทดสอบ หรือมีชื่อในข้อมูลส่วนอื่น (พัสดุ การจอง) — วันที่อิงวันนี้
const set = (no: string, patch: Partial<Room>) => Object.assign(rooms[no], patch)
set('305', {
  size: 32, rent: 9500, status: 'occupied',
  description: 'ห้องมุม หันทิศเหนือ มีแอร์ 1 เครื่อง เตียง ตู้เสื้อผ้า และเครื่องทำน้ำอุ่น',
  owner: { ...person('สมชาย ใจดี', '0812345678', 'owner@dormmate.test', 17), livesHere: false },
  tenant: person('มานี มีนา', '0891112233', 'manee@example.com', 120),
  contract: { start: dayFromToday(-120), end: dayFromToday(245) },
})
set('412', {
  size: 35, rent: 12000, status: 'occupied',
  description: 'ห้องสตูดิโอ ระเบียงวิวสระว่ายน้ำ มีแอร์ 2 เครื่อง และเฟอร์นิเจอร์ครบ',
  owner: { ...person('วิชัย ทองดี', '0867778899', 'wichai@example.com', 700), livesHere: false },
  tenant: person('สมหญิง รักสะอาด', '0823456789', 'tenant@dormmate.test', 16),
  contract: { start: dayFromToday(-345), end: dayFromToday(20) },
})
set('109', { status: 'vacant', tenant: null, contract: null, owner: { ...person('อรอุมา พงษ์ไทย', '0811090000', 'onuma@example.com', 900), livesHere: true } })
set('508', { status: 'vacant', tenant: null, contract: null, owner: { ...person('ประวิทย์ แสงดี', '0815080000', 'prawit@example.com', 640), livesHere: true } })
set('511', { status: 'vacant', tenant: null, contract: null, owner: { ...person('ธนพล วงศ์ใหญ่', '0816030000', 'thanapol@example.com', 520), livesHere: true } })
set('207', {
  status: 'occupied',
  owner: { ...person('เอกชัย มั่นคง', '0812070000', 'ekachai@example.com', 800), livesHere: false },
  tenant: person('กานดา ศรีสุข', '0892070000', 'kanda@example.com', 200),
  contract: { start: dayFromToday(-200), end: dayFromToday(165) },
})
// สัญญาใกล้หมดอีก 2 ห้อง (รวม 412 เป็น 3)
set('506', {
  status: 'occupied',
  owner: { ...person('วรรณา บุญมา', '0815060000', 'wanna@example.com', 750), livesHere: false },
  tenant: person('ปิยะ แก้วใส', '0895060000', 'piya@example.com', 353),
  contract: { start: dayFromToday(-353), end: dayFromToday(12) },
})
set('108', {
  status: 'occupied',
  owner: { ...person('ประเสริฐ ทองคำ', '0811080000', 'prasert@example.com', 820), livesHere: false },
  tenant: person('กิตติ จันทร์เพ็ญ', '0891080000', 'kitti@example.com', 338),
  contract: { start: dayFromToday(-338), end: dayFromToday(27) },
})

// ---- ฝั่งลูกบ้าน ----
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

// ---- ใช้ร่วมกันทั้งระบบ ----
// มีผู้อยู่ = มีผู้เช่า หรือเจ้าของอยู่เอง
export const isOccupied = (r: Room) => Boolean(r.tenant) || Boolean(r.owner?.livesHere)
export const isEnding = (r: Room) => Boolean(r.tenant && r.contract && contractInfo(r.contract).state === 'ending')
// ชื่อคนที่อยู่ในห้อง (ผู้รับพัสดุ ผู้รับข่าว): ผู้เช่าก่อน ไม่มีก็เจ้าของที่อยู่เอง
export const occupantOf = (roomNo: string) => {
  const r = rooms[roomNo]
  return r ? (r.tenant?.name ?? (r.owner?.livesHere ? r.owner.name : undefined)) : undefined
}
export const roomExists = (roomNo: string) => roomNo in rooms
export const occupiedRoomsOnFloors = (floors: number[]) =>
  Object.values(rooms).filter((r) => isOccupied(r) && (floors.length === 0 || floors.includes(r.floor))).length
export const occupancy = () => ({ occupied: occupiedRoomsOnFloors([]), total: Object.keys(rooms).length })

// ---- ฝั่งแอดมิน ----
// TODO: รอ backend เพิ่ม endpoint ทะเบียนห้องสำหรับนิติบุคคล
export async function listRooms(): Promise<Room[]> {
  return structuredClone(Object.values(rooms)).sort((a, b) => Number(a.roomNo) - Number(b.roomNo))
}

function findRoom(roomNo: string) {
  const r = rooms[roomNo]
  if (!r) throw new Error(`ไม่พบห้อง ${roomNo}`)
  return r
}

export type RoomInfo = Pick<Room, 'roomNo' | 'floor' | 'size'>
export type RoomInfoField = keyof RoomInfo

// เลขห้อง 3 หลัก หลักแรก = ชั้น
export function validateRoomInfo(oldNo: string, v: { roomNo: string; floor: string; size: string }) {
  const e: Partial<Record<RoomInfoField, string>> = {}
  if (!/^\d{3}$/.test(v.roomNo)) e.roomNo = 'เลขห้องต้องเป็นตัวเลข 3 หลัก'
  else if (v.roomNo !== oldNo && roomExists(v.roomNo)) e.roomNo = `เลขห้อง ${v.roomNo} มีอยู่แล้ว`
  const floor = Number(v.floor)
  if (!FLOORS.includes(floor)) e.floor = `ชั้นต้องอยู่ระหว่าง ${FLOORS[0]}–${FLOORS[FLOORS.length - 1]}`
  else if (!e.roomNo && floor !== Math.floor(Number(v.roomNo) / 100)) e.floor = 'ชั้นไม่ตรงกับเลขห้อง'
  if (!(Number(v.size) > 0)) e.size = 'กรอกขนาดเป็นตัวเลขมากกว่า 0'
  return e
}

export async function updateRoomInfo(oldNo: string, v: { roomNo: string; floor: string; size: string }): Promise<Room> {
  const r = findRoom(oldNo)
  const first = Object.values(validateRoomInfo(oldNo, v))[0]
  if (first) throw new Error(first)
  Object.assign(r, { roomNo: v.roomNo, floor: Number(v.floor), size: Number(v.size) })
  if (v.roomNo !== oldNo) {
    delete rooms[oldNo]
    rooms[v.roomNo] = r
    // บัญชีและคำร้องของห้องย้ายตาม (พัสดุ/การจอง/บิล ให้ผู้เรียกย้ายด้วย renameParcelRoom / renameBookingRoom / renameBillRoom)
    // shortcut: mock ผูกข้อมูลด้วยเลขห้อง — backend จริงควรผูกด้วย id ห้อง จะได้ไม่ต้องไล่แก้ทุกตาราง
    renameRoomInMock(oldNo, v.roomNo)
  }
  return structuredClone(r)
}

export function validateContract(c: Contract) {
  if (!c.start || !c.end) return 'กรุณาเลือกวันเริ่มและวันสิ้นสุดสัญญา'
  if (c.end <= c.start) return 'วันสิ้นสุดสัญญาต้องหลังวันเริ่ม'
  return ''
}

export async function updateContract(roomNo: string, c: Contract): Promise<Room> {
  const r = findRoom(roomNo)
  if (!r.tenant) throw new Error('ห้องนี้ไม่มีผู้เช่า')
  const err = validateContract(c)
  if (err) throw new Error(err)
  r.contract = { ...c }
  notify({ kind: 'room', text: `นิติบุคคลอัปเดตสัญญาเช่า สิ้นสุด ${formatDate(c.end)}`, link: '/room', to: (u) => u.roomNo === r.roomNo })
  return structuredClone(r)
}

// ย้ายผู้เช่าออก: ห้องกลับเป็นว่าง (ถ้าเจ้าของไม่ได้อยู่เอง) และปิดบัญชีผู้เช่า
// บิลและพัสดุเดิมให้ผู้เรียกปิดด้วย closeTenantBills / closeTenantParcels
export async function moveOutTenant(roomNo: string): Promise<Room> {
  const r = findRoom(roomNo)
  if (!r.tenant) throw new Error('ห้องนี้ไม่มีผู้เช่า')
  notify({ kind: 'room', text: `คุณ${r.tenant.name}ย้ายออกจากห้อง ${r.roomNo} แล้ว`, link: '/room', to: (u) => u.roomNo === r.roomNo && u.role === 'owner' })
  disableTenantAccount(roomNo)
  r.tenant = null
  r.contract = null
  r.status = 'vacant'
  return structuredClone(r)
}

export async function assignTenant(roomNo: string, p: Person, c: Contract): Promise<Room> {
  const r = findRoom(roomNo)
  if (r.tenant) throw new Error(`ห้อง ${roomNo} มีผู้เช่าแล้ว`)
  const err = validateContract(c)
  if (err) throw new Error(err)
  Object.assign(r, { tenant: { ...p }, contract: { ...c }, status: 'occupied' })
  return structuredClone(r)
}

export async function assignOwner(roomNo: string, p: Person): Promise<Room> {
  const r = findRoom(roomNo)
  if (r.owner) throw new Error(`ห้อง ${roomNo} มีเจ้าของแล้ว`)
  // ไม่มีผู้เช่า = ถือว่าเจ้าของเข้าอยู่เอง
  r.owner = { ...p, livesHere: !r.tenant }
  return structuredClone(r)
}

// บิลและพัสดุของผู้เช่าที่ย้ายออกแล้วติดชื่อไว้ใน formerTenant: ผู้เช่าคนใหม่ต้องไม่เห็น เจ้าของห้องและนิติบุคคลยังเห็น
export const canSeeRoomItem = (u: User, x: { roomNo: string; formerTenant?: string }) =>
  x.roomNo === u.roomNo && (!x.formerTenant || u.role === 'owner')
// ชื่อเจ้าของรายการสำหรับฝั่งแอดมิน
export const itemOwner = (x: { roomNo: string; formerTenant?: string }) =>
  x.formerTenant ? `${x.formerTenant} (ย้ายออกแล้ว)` : occupantOf(x.roomNo)

// ใช้ตรวจคำขอสมัครสมาชิก
export const peekRoom = (roomNo: string) => (rooms[roomNo] ? structuredClone(rooms[roomNo]) : undefined)

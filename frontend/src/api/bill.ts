import type { User } from './types.ts'
import { localDate, toDay } from './format.ts'
import { notify } from './notify.ts'
import { FLOORS, canSeeRoomItem, occupantOf } from './room.ts'

// TODO: ยังไม่มีใน api-spec — ข้อมูลตัวอย่างในหน่วยความจำ (รีเฟรชแล้วกลับค่าเดิม) รอ backend เพิ่ม endpoint บิล
export type BillStatus = 'unpaid' | 'checking' | 'paid' | 'cancelled'

export interface Meter {
  prev: number
  curr: number
  rate: number // บาทต่อหน่วยของเดือนนั้น เก็บไว้ในบิล ขึ้นราคาทีหลังบิลเก่าไม่เปลี่ยน
}

export interface Bill {
  id: string
  roomNo: string
  month: string // YYYY-MM รอบที่ใช้น้ำใช้ไฟ
  dueDate: string // YYYY-MM-DD
  water: Meter
  electric: Meter
  status: BillStatus
  rejectReason?: string // นิติตีสลิปกลับ: สถานะกลับเป็น unpaid พร้อมเหตุผล
  cancelReason?: string // นิติยกเลิกบิลที่ส่งผิด เก็บไว้เป็นหลักฐาน ไม่ลบทิ้ง
  formerTenant?: string // ชื่อผู้เช่าที่ย้ายออกไปแล้ว บิลนี้เป็นของคนนั้น
  slipUrl?: string
  paidAt?: string
  paidBy?: 'slip' | 'cash'
}

export const units = (m: Meter) => m.curr - m.prev
// ปัดเป็นสตางค์ กันเศษทศนิยมของ number ตอนราคาต่อหน่วยไม่เป็นจำนวนเต็ม
const satang = (n: number) => Math.round(n * 100) / 100
export const meterCost = (m: Meter) => satang(units(m) * m.rate)
export const billTotal = (b: Pick<Bill, 'water' | 'electric'>) => satang(meterCost(b.water) + meterCost(b.electric))
export const isOverdue = (b: Bill) => b.status === 'unpaid' && b.dueDate < localDate()

// "เหลืออีก 5 วัน" / "เลยมาแล้ว 25 วัน"
export function dueText(b: Bill) {
  const days = Math.round((Date.parse(b.dueDate) - Date.parse(localDate())) / 86_400_000)
  return days > 0 ? `เหลืออีก ${days} วัน` : days === 0 ? 'ครบกำหนดวันนี้' : `เลยมาแล้ว ${-days} วัน`
}

export const baht = (n: number) => n.toLocaleString('th-TH') + ' บาท'
export const monthLabel = (month: string) =>
  new Date(month + '-01T00:00').toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })

// บิลย้อนหลัง n รอบ: 0 = ล่าสุด (ครบกำหนดอีก 5 วัน)
const rates = { water: 18, electric: 7 } // บาทต่อหน่วยที่ใช้กับบิลรอบถัดไป นิติแก้ได้
function sample(roomNo: string, n: number, water: [number, number], electric: [number, number], extra: Partial<Bill> = {}): Bill {
  const d = new Date()
  const m = new Date(d.getFullYear(), d.getMonth() - 1 - n, 1)
  const paid = new Date()
  paid.setDate(paid.getDate() - 30 * n + 2)
  return {
    id: `b${roomNo}-${n}`,
    roomNo,
    month: toDay(m).slice(0, 7),
    dueDate: localDate(5 - 30 * n),
    water: { prev: water[0], curr: water[1], rate: rates.water },
    electric: { prev: electric[0], curr: electric[1], rate: rates.electric },
    status: 'paid',
    paidAt: paid.toISOString(),
    paidBy: 'slip',
    ...extra,
  }
}

// 412: รอชำระ 1 ใบ · 305: สลิปถูกตีกลับ 1 ใบ และเกินกำหนด 1 ใบ
const bills: Bill[] = [
  sample('412', 0, [212, 220], [1230, 1350], { status: 'unpaid', paidAt: undefined }),
  sample('412', 1, [205, 212], [1118, 1230]),
  sample('412', 2, [197, 205], [1001, 1118]),
  sample('412', 3, [190, 197], [890, 1001]),
  sample('412', 4, [182, 190], [782, 890]),
  sample('412', 5, [175, 182], [690, 782]),
  sample('305', 0, [340, 351], [2410, 2565], { status: 'unpaid', paidAt: undefined, rejectReason: 'ยอดในสลิปไม่ตรงกับยอดบิล' }),
  sample('305', 1, [330, 340], [2268, 2410], { status: 'unpaid', paidAt: undefined }),
  sample('305', 2, [321, 330], [2130, 2268]),
  sample('305', 3, [312, 321], [1995, 2130]),
  sample('305', 4, [302, 312], [1868, 1995]),
  sample('305', 5, [293, 302], [1750, 1868]),
]

const NOT_PAID: Partial<Bill> = { status: 'unpaid', paidAt: undefined, paidBy: undefined }
const DEMO_SLIP = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="300"><rect width="240" height="300" fill="#eef1f4"/><text x="120" y="150" font-size="20" text-anchor="middle" fill="#5a6178">สลิปตัวอย่าง</text></svg>',
)

// เลขมิเตอร์ล่าสุดของทุกห้อง รวมห้องว่าง ผู้อยู่ใหม่จะได้เริ่มนับจากเลขจริง
const meters: Record<string, { water: number; electric: number }> = {}
FLOORS.forEach((f) => {
  for (let n = 1; n <= 12; n++) {
    const no = `${f}${String(n).padStart(2, '0')}`
    const i = f * 12 + n
    const water = 150 + i * 5
    const electric = 1000 + i * 23
    meters[no] = { water, electric }
    if (!occupantOf(no) || no === '412' || no === '305') continue
    const w = 6 + (i % 5)
    const e = 80 + ((i * 13) % 90)
    // ส่วนใหญ่จ่ายแล้ว บางห้องรอตรวจสลิป รอชำระ หรือค้างจากรอบก่อน
    const latest: Partial<Bill> = i % 11 === 3 ? { ...NOT_PAID, status: 'checking', slipUrl: DEMO_SLIP } : i % 7 === 2 ? NOT_PAID : {}
    bills.push(
      sample(no, 0, [water - w, water], [electric - e, electric], latest),
      sample(no, 1, [water - 2 * w, water - w], [electric - 2 * e, electric - e], i % 14 === 2 ? NOT_PAID : {}),
    )
  }
})
for (const b of [...bills].reverse()) if (b.roomNo === '412' || b.roomNo === '305') meters[b.roomNo] = { water: b.water.curr, electric: b.electric.curr }

const tell = (b: Bill, text: string, at?: string) => notify({ kind: 'bill', text, link: `/bills/${b.id}`, at, to: (u) => canSeeRoomItem(u, b) })
const tellNew = (b: Bill, at?: string) => tell(b, `บิล${monthLabel(b.month)} มาแล้ว ยอด ${baht(billTotal(b))}`, at)
const tellRejected = (b: Bill, at?: string) => tell(b, `สลิปบิล${monthLabel(b.month)} ไม่ผ่าน: ${b.rejectReason}`, at)
// แจ้งเตือนตัวอย่าง: บิลล่าสุดของห้องที่มีบัญชีทดสอบ
for (const b of bills.filter((x) => x.id === 'b412-0' || x.id === 'b305-0')) {
  tellNew(b, new Date(Date.now() - 2 * 86_400_000).toISOString())
  if (b.rejectReason) tellRejected(b, new Date(Date.now() - 5 * 3_600_000).toISOString())
}

// ใหม่ไปเก่า เดือนเดียวกันบิลที่ใช้จริงมาก่อนบิลที่ยกเลิก
const byMonth = (a: Bill, b: Bill) => b.month.localeCompare(a.month) || Number(a.status === 'cancelled') - Number(b.status === 'cancelled')
// บิลที่ยังใช้จริงของห้อง ใหม่ไปเก่า
const activeBills = (roomNo: string) => bills.filter((b) => b.roomNo === roomNo && b.status !== 'cancelled').sort(byMonth)

export async function listMyBills(user: User): Promise<Bill[]> {
  return structuredClone(bills.filter((b) => canSeeRoomItem(user, b))).sort(byMonth)
}

// ยอดค้างจ่ายสำหรับหน้าแรก นับแบบ sync เหมือน waitingCount ของพัสดุ
export function owedSummary(user: User) {
  const mine = activeBills(user.roomNo).filter((b) => canSeeRoomItem(user, b))
  const unpaid = mine.filter((b) => b.status === 'unpaid')
  const next = unpaid.at(-1) // ครบกำหนดก่อน
  return { any: mine.length > 0, checking: mine.some((b) => b.status === 'checking'), count: unpaid.length, total: satang(unpaid.reduce((s, b) => s + billTotal(b), 0)), next: next && structuredClone(next) }
}

export async function getBill(user: User, id: string): Promise<Bill> {
  const b = bills.find((x) => x.id === id && canSeeRoomItem(user, x))
  if (!b) throw new Error('ไม่พบบิลนี้')
  return structuredClone(b)
}

const SLIP_MAX_MB = 5
export function slipError(file: File) {
  if (!['image/jpeg', 'image/png'].includes(file.type)) return 'ใช้ไฟล์รูป JPG หรือ PNG เท่านั้น'
  if (file.size > SLIP_MAX_MB * 1024 * 1024) return `ไฟล์ต้องไม่เกิน ${SLIP_MAX_MB} MB`
  return ''
}

export async function submitSlip(user: User, id: string, file: File): Promise<Bill> {
  const b = bills.find((x) => x.id === id && canSeeRoomItem(user, x))
  if (!b) throw new Error('ไม่พบบิลนี้')
  if (b.status !== 'unpaid') throw new Error(b.status === 'cancelled' ? 'บิลนี้ถูกยกเลิกแล้ว ไม่ต้องจ่าย' : 'บิลนี้ส่งสลิปไปแล้ว')
  const bad = slipError(file)
  if (bad) throw new Error(bad)
  b.status = 'checking'
  b.slipUrl = URL.createObjectURL(file)
  delete b.rejectReason
  return structuredClone(b)
}

// ย้ายผู้เช่าออก: บิลที่มีอยู่ทั้งหมดเป็นของคนเดิม นิติบุคคลยังตามเก็บได้
export function closeTenantBills(roomNo: string, name: string) {
  for (const b of bills) if (b.roomNo === roomNo && !b.formerTenant) b.formerTenant = name
}

// นิติบุคคลเปลี่ยนเลขห้อง: บิลของห้องย้ายไปเลขใหม่
export function renameBillRoom(oldNo: string, newNo: string) {
  for (const b of bills) if (b.roomNo === oldNo) b.roomNo = newNo
  meters[newNo] = meters[oldNo]
  delete meters[oldNo]
}

// ---- ฝั่งแอดมิน ----
export const checkingBillCount = () => bills.filter((b) => b.status === 'checking').length
export const getRates = () => ({ ...rates })
export const currentRound = () => localDate().slice(0, 7)

export async function listAllBills(): Promise<Bill[]> {
  return structuredClone(bills).sort((a, b) => b.month.localeCompare(a.month) || Number(a.roomNo) - Number(b.roomNo) || byMonth(a, b))
}

export interface MeterRow {
  roomNo: string
  name: string
  prev: { water: number; electric: number }
  lastUnits?: { water: number; electric: number } // หน่วยรอบก่อน ไว้เตือนเมื่อสูงผิดปกติ
}

// ห้องที่มีผู้อยู่และยังไม่ได้ส่งบิลรอบนี้
export async function listMeterRows(): Promise<MeterRow[]> {
  const month = currentRound()
  return Object.keys(meters)
    .sort((a, b) => Number(a) - Number(b))
    .flatMap((roomNo) => {
      const name = occupantOf(roomNo)
      const mine = activeBills(roomNo)
      if (!name || mine[0]?.month === month) return []
      return [{ roomNo, name, prev: { ...meters[roomNo] }, lastUnits: mine[0] && { water: units(mine[0].water), electric: units(mine[0].electric) } }]
    })
}

export interface Reading {
  roomNo: string
  water: number
  electric: number
}

export function rateError(r: { water: number; electric: number }) {
  return [r.water, r.electric].every((n) => Number.isFinite(n) && n > 0) ? '' : 'ราคาต่อหน่วยต้องมากกว่า 0'
}

// ตรวจครบทุกห้องก่อนแล้วค่อยบันทึก จะได้ไม่มีบิลที่ส่งไปครึ่งเดียว
export async function issueBills(readings: Reading[], newRates: { water: number; electric: number }, dueDate: string): Promise<number> {
  const month = currentRound()
  if (readings.length === 0) throw new Error('ยังไม่มีห้องที่กรอกเลขมิเตอร์')
  const bad = rateError(newRates)
  if (bad) throw new Error(bad)
  if (!dueDate || dueDate < localDate()) throw new Error('วันครบกำหนดต้องเป็นวันนี้หรือหลังจากนี้')
  for (const r of readings) {
    const prev = meters[r.roomNo]
    if (!prev || !occupantOf(r.roomNo)) throw new Error(`ห้อง ${r.roomNo} ไม่มีผู้อยู่แล้ว`)
    if (activeBills(r.roomNo).some((b) => b.month === month)) throw new Error(`ห้อง ${r.roomNo} ส่งบิลรอบนี้ไปแล้ว`)
    if (r.water < prev.water || r.electric < prev.electric) throw new Error(`ห้อง ${r.roomNo}: เลขมิเตอร์น้อยกว่าครั้งก่อน`)
  }
  Object.assign(rates, newRates)
  for (const r of readings) {
    const prev = meters[r.roomNo]
    const b: Bill = {
      id: `b${r.roomNo}-${month}-${bills.length}`, // ออกใหม่หลังยกเลิกได้ id ไม่ซ้ำใบเดิม
      roomNo: r.roomNo,
      month,
      dueDate,
      water: { prev: prev.water, curr: r.water, rate: rates.water },
      electric: { prev: prev.electric, curr: r.electric, rate: rates.electric },
      status: 'unpaid',
    }
    bills.push(b)
    tellNew(b)
    meters[r.roomNo] = { water: r.water, electric: r.electric }
  }
  return readings.length
}

function findBill(id: string, status: BillStatus) {
  const b = bills.find((x) => x.id === id)
  if (!b) throw new Error('ไม่พบบิลนี้')
  if (b.status !== status) throw new Error('สถานะบิลเปลี่ยนไปแล้ว กรุณาเปิดหน้านี้ใหม่')
  return b
}

export async function approveSlip(id: string): Promise<Bill> {
  const b = Object.assign(findBill(id, 'checking'), { status: 'paid', paidBy: 'slip', paidAt: new Date().toISOString() })
  tell(b, `สลิปบิล${monthLabel(b.month)} ผ่านแล้ว ชำระครบ ${baht(billTotal(b))}`)
  return structuredClone(b)
}

export async function rejectSlip(id: string, reason: string): Promise<Bill> {
  if (!reason.trim()) throw new Error('กรุณาใส่เหตุผล')
  const b = Object.assign(findBill(id, 'checking'), { status: 'unpaid', rejectReason: reason.trim() })
  delete b.slipUrl
  tellRejected(b)
  return structuredClone(b)
}

export async function recordCash(id: string): Promise<Bill> {
  const b = Object.assign(findBill(id, 'unpaid'), { status: 'paid', paidBy: 'cash', paidAt: new Date().toISOString() })
  delete b.rejectReason
  tell(b, `รับเงินสดบิล${monthLabel(b.month)} แล้ว ${baht(billTotal(b))}`)
  return structuredClone(b)
}

// เหตุที่ยกเลิกไม่ได้ — ค่าว่าง = ยกเลิกได้
export function cancelProblem(b: Bill): string {
  if (b.status === 'checking') return 'ลูกบ้านส่งสลิปแล้ว ตรวจสลิปก่อน'
  if (b.status !== 'unpaid') return 'ยกเลิกได้เฉพาะบิลที่ยังไม่จ่าย'
  // บิลรอบหลังนับต่อจากเลขของใบนี้ ยกเลิกใบกลางแล้วเลขมิเตอร์จะไม่ต่อกัน
  if (activeBills(b.roomNo)[0]?.id !== b.id) return 'มีบิลรอบใหม่กว่าแล้ว ต้องยกเลิกใบล่าสุดก่อน'
  return ''
}

// ยกเลิกแล้วเลขมิเตอร์ของห้องย้อนกลับไปก่อนบิลนี้ เพื่อกรอกใหม่ได้
export async function cancelBill(id: string, reason: string): Promise<Bill> {
  if (!reason.trim()) throw new Error('กรุณาใส่เหตุผล')
  const b = findBill(id, 'unpaid')
  const problem = cancelProblem(b)
  if (problem) throw new Error(problem)
  Object.assign(b, { status: 'cancelled', cancelReason: reason.trim() })
  delete b.rejectReason
  meters[b.roomNo] = { water: b.water.prev, electric: b.electric.prev }
  tell(b, `บิล${monthLabel(b.month)} ถูกยกเลิก ไม่ต้องจ่ายใบนี้: ${b.cancelReason}`)
  return structuredClone(b)
}

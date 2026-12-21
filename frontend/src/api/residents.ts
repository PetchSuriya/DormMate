// TODO: ยังไม่มีใน api-spec — ค้นผู้อยู่ตามเลขห้อง และคำขอสมัครสมาชิกที่รอนิติบุคคลอนุมัติ รอ backend เพิ่ม endpoint
import { localDate } from './format.ts'
import { activateAccount, addPendingAccount, dropPendingAccount, emailTaken } from './mockApi.ts'
import { USE_MOCK } from './mode.ts'
import { PASSWORD_RULE, isStrongPassword } from './profile.ts'
import { assignOwner, assignTenant, peekRoom, roomExists, type Contract } from './room.ts'

export interface RoomResident {
  roomNo: string
  name: string
}

// ห้องที่มีคนอยู่ (ผู้เช่า หรือเจ้าของที่อยู่เอง) — ห้องว่างหรือไม่มีในระบบได้ undefined
export function findResident(roomNo: string): RoomResident | undefined {
  const r = peekRoom(roomNo)
  const name = r?.tenant?.name ?? (r?.owner?.livesHere ? r.owner.name : undefined)
  return name ? { roomNo, name } : undefined
}

// ---- คำขอสมัครสมาชิก ----
export type SignupRole = 'owner' | 'tenant'
export const SIGNUP_ROLE_LABEL: Record<SignupRole, string> = { owner: 'เจ้าของห้อง', tenant: 'ผู้เช่า' }

export interface Signup {
  id: string
  name: string
  email: string
  phone: string
  roomNo: string // เลขห้องที่กรอกตอนสมัคร
  role: SignupRole
  createdAt: string
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
// ต่อ backend จริง: อนุมัติแล้วยังล็อกอินไม่ได้ จึงไม่มีคำขอตัวอย่าง (หน้าสมัครก็ซ่อนไว้)
const signups: Signup[] = !USE_MOCK ? [] : [
  { id: 's1', name: 'อรุณ แสงทอง', email: 'arun@example.com', phone: '0890000001', roomNo: '502', role: 'tenant', createdAt: hoursAgo(26) },
  { id: 's2', name: 'กานต์ ศรีวงศ์', email: 'kan@example.com', phone: '0890000002', roomNo: '412', role: 'tenant', createdAt: hoursAgo(3) },
  { id: 's3', name: 'ภูมิ ชัยมงคล', email: 'phum@example.com', phone: '0890000003', roomNo: '799', role: 'owner', createdAt: hoursAgo(1) },
]

for (const s of signups) addPendingAccount(s.email, 'password123')

// ---- ฝั่งผู้สมัคร ----
export interface SignupInput {
  name: string
  email: string
  phone: string
  password: string
  roomNo: string
  role: SignupRole | ''
}
export type SignupErrors = Partial<Record<keyof SignupInput, string>>

// ไม่บอกผู้สมัครว่าห้องมีใครอยู่ (ข้อมูลส่วนตัว) เรื่องห้องมีคนแล้วให้นิติบุคคลเห็นตอนตรวจ
export function validateSignup(v: SignupInput): SignupErrors {
  const e: SignupErrors = {}
  if (!v.role) e.role = 'เลือกว่าคุณเป็นเจ้าของห้องหรือผู้เช่า'
  if (!/^\d{3}$/.test(v.roomNo.trim())) e.roomNo = 'กรอกเลขห้อง 3 หลัก เช่น 412'
  else if (!roomExists(v.roomNo.trim())) e.roomNo = `ไม่พบห้อง ${v.roomNo.trim()} ในอาคารนี้`
  const name = v.name.trim()
  if (name.length < 2 || name.length > 100) e.name = 'กรอกชื่อและนามสกุล'
  if (!/^0\d{9}$/.test(v.phone.trim())) e.phone = 'เบอร์โทรต้องเป็นตัวเลข 10 หลัก ขึ้นต้นด้วย 0'
  const email = v.email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@example.com'
  else if (emailTaken(email)) e.email = 'อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบ'
  if (!isStrongPassword(v.password)) e.password = `รหัสผ่านต้องยาว${PASSWORD_RULE}`
  return e
}

let signupSeq = signups.length
export async function createSignup(v: SignupInput): Promise<Signup> {
  const first = Object.values(validateSignup(v))[0]
  if (first) throw new Error(first)
  signupSeq += 1
  const s: Signup = {
    id: 's' + signupSeq,
    name: v.name.trim(),
    email: v.email.trim().toLowerCase(),
    phone: v.phone.trim(),
    roomNo: v.roomNo.trim(),
    role: v.role as SignupRole, // validateSignup ตรวจแล้วว่าไม่ว่าง
    createdAt: new Date().toISOString(),
  }
  addPendingAccount(s.email, v.password)
  signups.push(s)
  return { ...s }
}

// ---- ฝั่งแอดมิน ----
// ปัญหาที่ทำให้อนุมัติไม่ได้ — ค่าว่าง = ผ่านการเช็ก
export function signupProblem(s: Signup): string {
  const r = peekRoom(s.roomNo)
  if (!r) return `ไม่พบห้อง ${s.roomNo}`
  if (s.role === 'owner' && r.owner) return `ห้อง ${s.roomNo} มีเจ้าของแล้ว (คุณ${r.owner.name})`
  if (s.role === 'tenant' && r.tenant) return `ห้อง ${s.roomNo} มีผู้เช่าแล้ว (คุณ${r.tenant.name}) ต้องย้ายออกก่อน`
  return ''
}

export const pendingSignupCount = () => signups.length

export async function listSignups(): Promise<Signup[]> {
  return structuredClone(signups).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

function take(id: string) {
  const i = signups.findIndex((s) => s.id === id)
  if (i < 0) throw new Error('ไม่พบคำขอนี้ อาจมีคนจัดการไปแล้ว')
  return { s: signups[i], i }
}

// อนุมัติ: เปิดบัญชีและผูกกับห้อง — ผู้เช่าต้องมีสัญญา
// shortcut: mock ยังไม่ส่งอีเมลแจ้งผู้สมัคร — backend จริงต้องส่ง
export async function approveSignup(id: string, contract?: Contract): Promise<Signup> {
  const { s, i } = take(id)
  const problem = signupProblem(s)
  if (problem) throw new Error(problem)
  const p = { name: s.name, phone: s.phone, email: s.email, since: localDate(0) }
  if (s.role === 'tenant') {
    if (!contract) throw new Error('กรุณาใส่วันเริ่มและวันสิ้นสุดสัญญา')
    await assignTenant(s.roomNo, p, contract)
  } else await assignOwner(s.roomNo, p)
  activateAccount(s)
  signups.splice(i, 1)
  return s
}

export async function rejectSignup(id: string, reason: string): Promise<Signup> {
  if (!reason.trim()) throw new Error('กรุณาใส่เหตุผล')
  const { s, i } = take(id)
  signups.splice(i, 1)
  dropPendingAccount(s.email) // สมัครใหม่ด้วยอีเมลเดิมได้
  return s
}

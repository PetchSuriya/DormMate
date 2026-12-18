// TODO: ยังไม่มีใน api-spec — ค้นผู้อยู่ตามเลขห้อง และคำขอสมัครสมาชิกที่รอนิติบุคคลอนุมัติ รอ backend เพิ่ม endpoint
import { localDate } from './format.ts'
import { assignOwner, assignTenant, peekRoom, type Contract } from './room.ts'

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
const signups: Signup[] = [
  { id: 's1', name: 'อรุณ แสงทอง', email: 'arun@example.com', phone: '0890000001', roomNo: '502', role: 'tenant', createdAt: hoursAgo(26) },
  { id: 's2', name: 'กานต์ ศรีวงศ์', email: 'kan@example.com', phone: '0890000002', roomNo: '412', role: 'tenant', createdAt: hoursAgo(3) },
  { id: 's3', name: 'ภูมิ ชัยมงคล', email: 'phum@example.com', phone: '0890000003', roomNo: '799', role: 'owner', createdAt: hoursAgo(1) },
]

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
// shortcut: ยังไม่สร้างบัญชีล็อกอินจริงใน mock — backend จริงเปิดใช้บัญชีและส่งอีเมล
export async function approveSignup(id: string, contract?: Contract): Promise<Signup> {
  const { s, i } = take(id)
  const problem = signupProblem(s)
  if (problem) throw new Error(problem)
  const p = { name: s.name, phone: s.phone, email: s.email, since: localDate(0) }
  if (s.role === 'tenant') {
    if (!contract) throw new Error('กรุณาใส่วันเริ่มและวันสิ้นสุดสัญญา')
    await assignTenant(s.roomNo, p, contract)
  } else await assignOwner(s.roomNo, p)
  signups.splice(i, 1)
  return s
}

export async function rejectSignup(id: string, reason: string): Promise<Signup> {
  if (!reason.trim()) throw new Error('กรุณาใส่เหตุผล')
  const { s, i } = take(id)
  signups.splice(i, 1)
  return s
}

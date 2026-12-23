// จำลอง backend ทั้ง 9 endpoint ตาม docs/api-spec.md (เก็บข้อมูลใน memory)
// รับ/คืนเหมือน HTTP: mockRequest(method, path, body, token) → { status, data }
// ponytail: in-memory, refresh = reset — เพิ่ม localStorage ถ้าต้อง demo ให้ข้อมูลค้าง

import * as seed from './mockData.ts'
import type { MockUser } from './mockData.ts'
import { notify } from './notify.ts'
import { CATEGORIES, STATUSES, STATUS_LABEL } from './types.ts'
import type { Category, Repair, RepairStatus, User } from './types.ts'

export interface RawResponse {
  status: number
  data: unknown
}

// body มาจากภายนอก → ตรวจเองทุก field ไม่เชื่อ type
type Body = Record<string, unknown> | null | undefined

const DELAY_MS = 300
const users: MockUser[] = structuredClone(seed.users)
const repairs: Repair[] = structuredClone(seed.repairs)

export const tellStatus = (r: Repair, at?: string) =>
  notify({ kind: 'repair', text: `คำร้อง "${r.title}" เปลี่ยนเป็น${STATUS_LABEL[r.status]}`, link: `/repairs/${r.id}`, at, to: (u) => u.id === r.userId })
// แจ้งเตือนตัวอย่างจากคำร้องที่นิติบุคคลรับเรื่องแล้ว
for (const r of repairs) if (r.status === 'in_progress' || r.status === 'done') tellStatus(r, r.updatedAt)

// นิติบุคคลเปลี่ยนเลขห้อง (เรียกจาก room.ts): บัญชีและคำร้องของห้องย้ายไปเลขใหม่
export function renameRoomInMock(oldNo: string, newNo: string) {
  for (const u of users) if (u.roomNo === oldNo) u.roomNo = newNo
  for (const r of repairs) if (r.roomNo === oldNo) r.roomNo = newNo
}

// ---- สมัครสมาชิก (เรียกจาก residents.ts) ----
// บัญชีที่รออนุมัติ: อีเมล → รหัสผ่าน แยกจากคำขอที่นิติบุคคลเห็น รหัสผ่านจึงไม่หลุดไปหน้าแอดมิน
const pendingAccounts = new Map<string, string>()
export const emailTaken = (email: string) => pendingAccounts.has(email) || users.some((u) => u.email === email && !u.disabled)
export const addPendingAccount = (email: string, password: string) => pendingAccounts.set(email, password)
export const dropPendingAccount = (email: string) => pendingAccounts.delete(email)
export function activateAccount(u: Pick<User, 'name' | 'email' | 'phone' | 'roomNo' | 'role'>) {
  const password = pendingAccounts.get(u.email)
  if (!password) throw new Error('ไม่พบบัญชีที่รออนุมัติ')
  // เคยย้ายออกแล้วกลับมาสมัครใหม่: บัญชีใหม่แทนบัญชีเดิม
  const old = users.findIndex((x) => x.email === u.email && x.disabled)
  if (old >= 0) users.splice(old, 1)
  users.push({ ...u, id: newId(), password, createdAt: now(), updatedAt: now() })
  pendingAccounts.delete(u.email)
}

// ย้ายผู้เช่าออก (เรียกจาก room.ts): ปิดบัญชีผู้เช่าของห้องนี้
export function disableTenantAccount(roomNo: string) {
  for (const u of users) if (u.roomNo === roomNo && u.role === 'tenant') u.disabled = true
}

export function changePasswordInMock(userId: string, current: string, next: string) {
  const u = users.find((x) => x.id === userId)
  if (u?.password !== current) throw new Error('รหัสผ่านปัจจุบันไม่ถูกต้อง')
  u.password = next
}

// ห้ามข้ามขั้น: pending → done ตรง ๆ ไม่ได้
// โหมดจำลองสมัครผ่าน residents.ts (มีขั้นนิติบุคคลอนุมัติ) ไม่ได้เรียก /auth/register
const NEXT_STATUS: Record<RepairStatus, RepairStatus[]> = {
  pending: ['in_progress', 'cancelled'],
  in_progress: ['done', 'cancelled'],
  done: [],
  cancelled: [],
}

const ok = (data: unknown, status = 200): RawResponse => ({ status, data: structuredClone(data) })
const fail = (status: number, code: string, message: string): RawResponse => ({
  status,
  data: { error: { code, message } },
})
const now = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
const newId = () =>
  Math.floor(Date.now() / 1000).toString(16).padStart(8, '0') +
  Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const publicUser = ({ password, ...u }: MockUser): User => u
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const isCategory = (v: unknown): v is Category => CATEGORIES.includes(v as Category)
const isStatus = (v: unknown): v is RepairStatus => STATUSES.includes(v as RepairStatus)

const userFromToken = (token: string | null) =>
  token?.startsWith('mock-') ? users.find((u) => u.id === token.slice(5) && !u.disabled) : undefined

const canSee = (user: User, repair: Repair) => user.role === 'admin' || repair.userId === user.id
const visibleRepairs = (user: User) =>
  repairs.filter((r) => canSee(user, r)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

// ---------- handlers ----------

function login(body: Body) {
  const email = str(body?.email).toLowerCase()
  const password = body?.password
  if (!email || !password) return fail(400, 'VALIDATION_ERROR', 'กรุณากรอกอีเมลและรหัสผ่าน')
  // รหัสถูกแต่ยังไม่อนุมัติ: บอกให้รอ (รหัสผิดได้ข้อความเดียวกับบัญชีทั่วไป)
  if (pendingAccounts.get(email) === password) return fail(403, 'PENDING_APPROVAL', 'บัญชีนี้รอนิติบุคคลอนุมัติ อนุมัติแล้วจึงเข้าสู่ระบบได้')
  const user = users.find((u) => u.email === email)
  if (!user || user.password !== password) return fail(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')
  if (user.disabled) return fail(403, 'ACCOUNT_DISABLED', 'บัญชีนี้ถูกปิดแล้ว เพราะย้ายออกจากห้อง หากมีข้อสงสัยติดต่อนิติบุคคล')
  return ok({ token: 'mock-' + user.id, user: publicUser(user) })
}

function updateMe(user: MockUser, body: Body) {
  const name = str(body?.name)
  const phone = str(body?.phone)
  if (name.length < 2 || name.length > 100) return fail(400, 'VALIDATION_ERROR', 'ชื่อต้องยาว 2–100 ตัวอักษร')
  if (phone && !/^\d{9,10}$/.test(phone)) return fail(400, 'VALIDATION_ERROR', 'เบอร์โทรต้องเป็นตัวเลข 9–10 หลัก')
  Object.assign(user, { name, phone, updatedAt: now() })
  return ok(publicUser(user))
}

function listRepairs(user: User, query: URLSearchParams) {
  const status = query.get('status')
  const category = query.get('category')
  if (status && !isStatus(status)) return fail(400, 'VALIDATION_ERROR', 'สถานะไม่ถูกต้อง')
  if (category && !isCategory(category)) return fail(400, 'VALIDATION_ERROR', 'หมวดหมู่ไม่ถูกต้อง')

  const page = Math.max(1, parseInt(query.get('page') ?? '') || 1)
  const limit = Math.min(100, Math.max(1, parseInt(query.get('limit') ?? '') || 20))
  const all = visibleRepairs(user).filter(
    (r) => (!status || r.status === status) && (!category || r.category === category),
  )
  return ok({
    data: all.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total: all.length, totalPages: Math.ceil(all.length / limit) },
  })
}

function createRepair(user: User, body: Body) {
  if (user.role === 'admin') return fail(403, 'FORBIDDEN', 'นิติบุคคลไม่สามารถแจ้งซ่อมได้')
  const category = body?.category
  const title = str(body?.title)
  const detail = str(body?.detail)
  if (!isCategory(category)) return fail(400, 'VALIDATION_ERROR', 'กรุณาเลือกหมวดหมู่')
  if (title.length < 3 || title.length > 100) return fail(400, 'VALIDATION_ERROR', 'หัวข้อต้องยาว 3–100 ตัวอักษร')
  if (detail.length < 5 || detail.length > 1000) return fail(400, 'VALIDATION_ERROR', 'รายละเอียดต้องยาว 5–1000 ตัวอักษร')

  const t = now()
  const repair: Repair = {
    id: newId(),
    userId: user.id,
    residentName: user.name,
    roomNo: user.roomNo,
    category,
    title,
    detail,
    status: 'pending',
    adminNote: '',
    createdAt: t,
    updatedAt: t,
  }
  repairs.push(repair)
  return ok(repair, 201)
}

function findRepair(user: User, id: string): { repair: Repair } | { error: RawResponse } {
  const repair = repairs.find((r) => r.id === id) // id ผิดรูปแบบ = หาไม่เจอ = 404
  if (!repair) return { error: fail(404, 'NOT_FOUND', 'ไม่พบคำร้อง') }
  if (!canSee(user, repair)) return { error: fail(403, 'FORBIDDEN', 'ไม่มีสิทธิ์เข้าถึงคำร้องนี้') }
  return { repair }
}

function updateStatus(user: User, repair: Repair, body: Body) {
  if (user.role !== 'admin') return fail(403, 'FORBIDDEN', 'เฉพาะนิติบุคคลเท่านั้น')
  const status = body?.status
  const note = body?.adminNote
  if (note != null && str(note).length > 500) return fail(400, 'VALIDATION_ERROR', 'หมายเหตุต้องไม่เกิน 500 ตัวอักษร')
  if (!isStatus(status) || !NEXT_STATUS[repair.status].includes(status))
    return fail(400, 'VALIDATION_ERROR', `เปลี่ยนสถานะจาก ${repair.status} เป็น ${String(status)} ไม่ได้`)
  Object.assign(repair, {
    status,
    adminNote: note != null ? str(note) : repair.adminNote,
    updatedAt: now(),
  })
  tellStatus(repair)
  return ok(repair)
}

function cancelRepair(user: User, repair: Repair) {
  const allowed =
    user.role === 'admin' ? NEXT_STATUS[repair.status].includes('cancelled') : repair.status === 'pending'
  if (!allowed) return fail(400, 'VALIDATION_ERROR', 'ยกเลิกได้เฉพาะคำร้องที่รอดำเนินการ')
  Object.assign(repair, { status: 'cancelled', updatedAt: now() })
  if (user.role === 'admin') tellStatus(repair)
  return ok(repair)
}

function dashboard(user: User) {
  const mine = visibleRepairs(user)
  const count = (s: RepairStatus) => mine.filter((r) => r.status === s).length
  return ok({
    repairs: {
      total: mine.length,
      pending: count('pending'),
      inProgress: count('in_progress'),
      done: count('done'),
      cancelled: count('cancelled'),
    },
    recentRepairs: mine.slice(0, 5).map(({ id, roomNo, title, category, status, createdAt }) => ({
      id, roomNo, title, category, status, createdAt,
    })),
  })
}

// ---------- router ----------

function route(method: string, path: string, body: Body, token: string | null): RawResponse {
  const [pathname, qs] = path.split('?')
  const query = new URLSearchParams(qs)

  if (method === 'POST' && pathname === '/auth/login') return login(body)

  const user = userFromToken(token)
  if (!user) return fail(401, 'UNAUTHORIZED', 'กรุณาเข้าสู่ระบบใหม่')

  if (pathname === '/users/me') {
    if (method === 'GET') return ok(publicUser(user))
    if (method === 'PUT') return updateMe(user, body)
  }
  if (pathname === '/repairs') {
    if (method === 'GET') return listRepairs(user, query)
    if (method === 'POST') return createRepair(user, body)
  }
  if (method === 'GET' && pathname === '/dashboard/summary') return dashboard(user)

  const m = pathname.match(/^\/repairs\/([^/]+)(\/status)?$/)
  if (m) {
    const found = findRepair(user, m[1])
    if ('error' in found) return found.error
    if (method === 'GET' && !m[2]) return ok(found.repair)
    if (method === 'PATCH' && m[2]) return updateStatus(user, found.repair, body)
    if (method === 'DELETE' && !m[2]) return cancelRepair(user, found.repair)
  }
  return fail(404, 'NOT_FOUND', 'ไม่พบ endpoint')
}

export async function mockRequest(method: string, path: string, body: unknown, token: string | null) {
  await new Promise((r) => setTimeout(r, DELAY_MS))
  return route(method, path, structuredClone(body) as Body, token)
}

// จุดเดียวที่หน้าเว็บเรียก API — สลับ mock/จริงด้วย VITE_USE_MOCK ใน .env
import { mockRequest, tellStatus } from './mockApi.ts'
import type { RawResponse } from './mockApi.ts'
import { USE_MOCK } from './mode.ts'
import type {
  ApiErrorBody,
  CreateRepairBody,
  DashboardSummary,
  LoginResponse,
  Paginated,
  RegisterBody,
  Repair,
  RepairListParams,
  UpdateMeBody,
  UpdateStatusBody,
  User,
} from './types.ts'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080/api'
const TOKEN_KEY = 'token'

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const logout = () => localStorage.removeItem(TOKEN_KEY)

async function httpRequest(method: Method, path: string, body: unknown, token: string | null): Promise<RawResponse> {
  try {
    const res = await fetch(BASE_URL + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    return { status: res.status, data: await res.json().catch(() => null) }
  } catch {
    return { status: 0, data: { error: { code: 'NETWORK_ERROR', message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้' } } }
  }
}

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const send = USE_MOCK ? mockRequest : httpRequest
  const { status, data } = await send(method, path, body, getToken())
  if (status >= 200 && status < 300) return data as T

  const err = (data as ApiErrorBody | null)?.error ?? { code: 'INTERNAL_ERROR', message: 'เกิดข้อผิดพลาด กรุณาลองใหม่' }
  // token หมดอายุ → กลับหน้า login (ยกเว้นตอน login เอง ที่ 401 แปลว่ารหัสผิด)
  if (err.code === 'UNAUTHORIZED') {
    logout()
    if (location.pathname !== '/login') location.href = '/login'
  }
  throw new ApiError(status, err.code, err.message)
}

const qs = (params: object = {}) => {
  const entries = Object.entries(params)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => [k, String(v)])
  return entries.length ? '?' + new URLSearchParams(entries).toString() : ''
}

// ---------- 9 endpoints ----------

export async function login(email: string, password: string): Promise<User> {
  const data = await request<LoginResponse>('POST', '/auth/login', { email, password })
  localStorage.setItem(TOKEN_KEY, data.token)
  return data.user
}

export async function register(body: RegisterBody): Promise<User> {
  const data = await request<LoginResponse>('POST', '/auth/register', body)
  localStorage.setItem(TOKEN_KEY, data.token)
  return data.user
}

export const getMe = () => request<User>('GET', '/users/me')
export const updateMe = (body: UpdateMeBody) => request<User>('PUT', '/users/me', body)

export const listRepairs = (params?: RepairListParams) => request<Paginated<Repair>>('GET', '/repairs' + qs(params))
export const createRepair = (body: CreateRepairBody) => request<Repair>('POST', '/repairs', body)
export const getRepair = (id: string) => request<Repair>('GET', `/repairs/${id}`)
export async function updateRepairStatus(id: string, body: UpdateStatusBody) {
  const repair = await request<Repair>('PATCH', `/repairs/${id}/status`, body)
  if (!USE_MOCK) tellStatus(repair) // กระดิ่งยังเป็นข้อมูลในหน้าเว็บ (โหมดจำลองแจ้งใน mockApi แล้ว)
  return repair
}
export const cancelRepair = (id: string) => request<Repair>('DELETE', `/repairs/${id}`)

export const getDashboardSummary = () => request<DashboardSummary>('GET', '/dashboard/summary')

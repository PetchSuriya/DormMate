// Types ตาม docs/api-spec.md — spec เปลี่ยน แก้ไฟล์นี้ที่เดียว

export const CATEGORIES = ['electrical', 'plumbing', 'air_conditioner', 'furniture', 'internet', 'other'] as const
export const STATUSES = ['pending', 'in_progress', 'done', 'cancelled'] as const

export type Role = 'owner' | 'tenant' | 'admin'
export type Category = (typeof CATEGORIES)[number]
export type RepairStatus = (typeof STATUSES)[number]

export const CATEGORY_LABEL: Record<Category, string> = {
  electrical: 'ไฟฟ้า',
  plumbing: 'ประปา',
  air_conditioner: 'แอร์',
  furniture: 'เฟอร์นิเจอร์',
  internet: 'อินเทอร์เน็ต',
  other: 'อื่น ๆ',
}

export const STATUS_LABEL: Record<RepairStatus, string> = {
  pending: 'รอดำเนินการ',
  in_progress: 'กำลังดำเนินการ',
  done: 'เสร็จแล้ว',
  cancelled: 'ยกเลิกแล้ว',
}

export interface User {
  id: string
  name: string
  email: string
  roomNo: string // admin = ""
  phone: string
  role: Role
  createdAt: string
  updatedAt: string
}

export interface Repair {
  id: string
  userId: string
  residentName: string
  roomNo: string
  category: Category
  title: string
  detail: string
  status: RepairStatus
  adminNote: string
  createdAt: string
  updatedAt: string
}

export interface LoginResponse {
  token: string
  user: User
}

// POST /auth/register — สมัครแล้วได้ token เลยเหมือน login (ไม่มีขั้นรออนุมัติ)
export interface RegisterBody {
  name: string
  email: string
  password: string
  roomNo: string
  phone: string
  role: Exclude<Role, 'admin'>
}

export interface UpdateMeBody {
  name: string
  phone?: string
}

export interface RepairListParams {
  status?: RepairStatus
  category?: Category
  page?: number
  limit?: number
}

export interface Paginated<T> {
  data: T[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

export interface CreateRepairBody {
  category: Category
  title: string
  detail: string
}

export interface UpdateStatusBody {
  status: Exclude<RepairStatus, 'pending'>
  adminNote?: string
}

export interface DashboardSummary {
  repairs: { total: number; pending: number; inProgress: number; done: number; cancelled: number }
  recentRepairs: Pick<Repair, 'id' | 'roomNo' | 'title' | 'category' | 'status' | 'createdAt'>[]
}

export interface ApiErrorBody {
  error: { code: string; message: string }
}

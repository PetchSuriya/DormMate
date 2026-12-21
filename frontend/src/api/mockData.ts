// ข้อมูลตั้งต้นของ mock — ใช้บัญชีทดสอบตาม docs/api-spec.md
// refresh หน้า = ข้อมูลกลับเป็นแบบนี้ใหม่
import type { Repair, User } from './types.ts'

export type MockUser = User & { password: string; disabled?: boolean } // disabled = ย้ายออกแล้ว เข้าสู่ระบบไม่ได้

const OWNER_ID = '676e1f2a9b1c4a0012ab34cd'
const TENANT_ID = '676e1f2a9b1c4a0012ab34ce'
const ADMIN_ID = '676e1f2a9b1c4a0012ab34cf'

export const users: MockUser[] = [
  {
    id: OWNER_ID,
    name: 'สมชาย ใจดี',
    email: 'owner@dormmate.test',
    password: 'password123',
    roomNo: '305',
    phone: '0812345678',
    role: 'owner',
    createdAt: '2026-12-01T07:30:00Z',
    updatedAt: '2026-12-01T07:30:00Z',
  },
  {
    id: TENANT_ID,
    name: 'สมหญิง รักสะอาด',
    email: 'tenant@dormmate.test',
    password: 'password123',
    roomNo: '412',
    phone: '0823456789',
    role: 'tenant',
    createdAt: '2026-12-02T07:30:00Z',
    updatedAt: '2026-12-02T07:30:00Z',
  },
  {
    id: ADMIN_ID,
    name: 'นิติบุคคล DormMate',
    email: 'admin@dormmate.test',
    password: 'password123',
    roomNo: '',
    phone: '021234567',
    role: 'admin',
    createdAt: '2026-12-01T07:00:00Z',
    updatedAt: '2026-12-01T07:00:00Z',
  },
]

const owner: Pick<Repair, 'userId' | 'residentName' | 'roomNo'> = { userId: OWNER_ID, residentName: 'สมชาย ใจดี', roomNo: '305' }
const tenant: Pick<Repair, 'userId' | 'residentName' | 'roomNo'> = { userId: TENANT_ID, residentName: 'สมหญิง รักสะอาด', roomNo: '412' }

// ครบ 4 status / 6 category / 2 เจ้าของ / วันที่ไม่ซ้ำ
export const repairs: Repair[] = [
  { id: '676e2b3c9b1c4a0012ab3501', ...owner, category: 'air_conditioner', title: 'แอร์ไม่เย็น', detail: 'เปิดแอร์แล้วมีแต่ลม ไม่เย็นตั้งแต่เมื่อวาน', status: 'pending', adminNote: '', createdAt: '2026-12-15T08:00:00Z', updatedAt: '2026-12-15T08:00:00Z' },
  { id: '676e2b3c9b1c4a0012ab3502', ...owner, category: 'plumbing', title: 'ก๊อกน้ำห้องน้ำรั่ว', detail: 'น้ำหยดตลอดเวลาแม้ปิดก๊อกสุดแล้ว', status: 'in_progress', adminNote: 'ช่างจะเข้าไปดูพรุ่งนี้ 10:00', createdAt: '2026-12-13T03:20:00Z', updatedAt: '2026-12-14T02:00:00Z' },
  { id: '676e2b3c9b1c4a0012ab3503', ...owner, category: 'electrical', title: 'ปลั๊กไฟข้างเตียงไม่มีไฟ', detail: 'เสียบที่ชาร์จแล้วไม่ติด ลองหลายเครื่องแล้ว', status: 'done', adminNote: 'เปลี่ยนเต้ารับใหม่แล้ว', createdAt: '2026-12-08T11:00:00Z', updatedAt: '2026-12-09T09:30:00Z' },
  { id: '676e2b3c9b1c4a0012ab3504', ...owner, category: 'internet', title: 'Wi-Fi หลุดบ่อย', detail: 'หลุดทุก 10-15 นาที โดยเฉพาะช่วงกลางคืน', status: 'cancelled', adminNote: '', createdAt: '2026-12-05T14:00:00Z', updatedAt: '2026-12-05T16:00:00Z' },
  { id: '676e2b3c9b1c4a0012ab3505', ...owner, category: 'furniture', title: 'บานพับตู้เสื้อผ้าหลุด', detail: 'ประตูตู้ฝั่งซ้ายปิดไม่สนิท บานพับหลวม', status: 'pending', adminNote: '', createdAt: '2026-12-14T06:45:00Z', updatedAt: '2026-12-14T06:45:00Z' },
  { id: '676e2b3c9b1c4a0012ab3506', ...tenant, category: 'other', title: 'กลิ่นอับในห้อง', detail: 'มีกลิ่นอับชื้นบริเวณมุมห้อง ไม่แน่ใจว่ามาจากไหน', status: 'pending', adminNote: '', createdAt: '2026-12-15T10:10:00Z', updatedAt: '2026-12-15T10:10:00Z' },
  { id: '676e2b3c9b1c4a0012ab3507', ...tenant, category: 'electrical', title: 'หลอดไฟห้องน้ำขาด', detail: 'กดสวิตช์แล้วไฟไม่ติด', status: 'done', adminNote: 'เปลี่ยนหลอด LED แล้ว', createdAt: '2026-12-10T09:00:00Z', updatedAt: '2026-12-10T15:00:00Z' },
  { id: '676e2b3c9b1c4a0012ab3508', ...tenant, category: 'air_conditioner', title: 'แอร์มีน้ำหยด', detail: 'น้ำหยดจากตัวแอร์ลงพื้นตลอด', status: 'in_progress', adminNote: 'รออะไหล่ท่อน้ำทิ้ง', createdAt: '2026-12-11T13:30:00Z', updatedAt: '2026-12-12T08:00:00Z' },
  { id: '676e2b3c9b1c4a0012ab3509', ...tenant, category: 'plumbing', title: 'ชักโครกกดไม่ลง', detail: 'กดแล้วน้ำไหลน้อย ต้องกดหลายครั้ง', status: 'pending', adminNote: '', createdAt: '2026-12-12T07:15:00Z', updatedAt: '2026-12-12T07:15:00Z' },
  { id: '676e2b3c9b1c4a0012ab3510', ...tenant, category: 'furniture', title: 'เก้าอี้โต๊ะทำงานขาหัก', detail: 'ขาเก้าอี้ด้านหลังแตก นั่งไม่ได้', status: 'cancelled', adminNote: 'ผู้แจ้งซื้อเก้าอี้ใหม่เอง', createdAt: '2026-12-03T12:00:00Z', updatedAt: '2026-12-04T10:00:00Z' },
]

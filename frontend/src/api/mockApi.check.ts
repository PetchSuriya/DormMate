// ตรวจกฎใน mockApi ตาม spec — รัน: npm run check:mock
import assert from 'node:assert/strict'
import { mockRequest } from './mockApi.ts'
import { listNotes, markRead } from './notify.ts'
import { deleteNews, saveNews } from './news.ts'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const req = async (m: string, p: string, b: unknown = null, t: string | null = null) => (await mockRequest(m, p, b, t)) as { status: number; data: any }

const tok = async (email: string) => (await req('POST', '/auth/login', { email, password: 'password123' })).data.token
const owner = await tok('owner@dormmate.test')
const tenant = await tok('tenant@dormmate.test')
const admin = await tok('admin@dormmate.test')

// auth
assert.equal((await req('POST', '/auth/login', { email: 'owner@dormmate.test', password: 'x' })).data.error.code, 'INVALID_CREDENTIALS')
assert.equal((await req('GET', '/users/me', null, 'bad')).status, 401)
assert.equal((await req('GET', '/users/me', null, owner)).data.password, undefined)

// เห็นเฉพาะของตัวเอง / admin เห็นหมด
const list = async (t: string, q = '') => (await req('GET', '/repairs' + q, null, t)).data
assert.equal((await list(owner)).pagination.total, 5)
assert.equal((await list(tenant)).pagination.total, 5)
assert.equal((await list(admin)).pagination.total, 10)
assert.equal((await list(admin, '?status=pending')).pagination.total, 4)
assert.equal((await list(admin, '?limit=3&page=4')).data.length, 1)
assert.equal((await req('GET', '/repairs?status=xxx', null, admin)).status, 400)

// ดูของคนอื่น / id ผิด
const tenantRepairId = (await list(tenant)).data[0].id
assert.equal((await req('GET', `/repairs/${tenantRepairId}`, null, owner)).status, 403)
assert.equal((await req('GET', '/repairs/abc', null, owner)).status, 404)

// สร้าง
assert.equal((await req('POST', '/repairs', { category: 'other', title: 'ทดสอบ', detail: 'รายละเอียด' }, admin)).status, 403)
assert.equal((await req('POST', '/repairs', { category: 'other', title: 'x', detail: 'รายละเอียด' }, owner)).status, 400)
const created = await req('POST', '/repairs', { category: 'other', title: 'ทดสอบ', detail: 'รายละเอียด' }, owner)
assert.equal(created.status, 201)
assert.equal(created.data.roomNo, '305')
const id = created.data.id

// เปลี่ยนสถานะ: เฉพาะ admin, ห้ามข้ามขั้น
const patch = (t: string, status: string) => req('PATCH', `/repairs/${id}/status`, { status }, t)
assert.equal((await patch(owner, 'in_progress')).status, 403)
assert.equal((await patch(admin, 'done')).status, 400)
assert.equal((await patch(admin, 'in_progress')).data.status, 'in_progress')

// ยกเลิก: owner ได้เฉพาะ pending, admin ได้ถ้ายังไม่ done/cancelled
assert.equal((await req('DELETE', `/repairs/${id}`, null, owner)).status, 400)
assert.equal((await req('DELETE', `/repairs/${id}`, null, admin)).data.status, 'cancelled')
assert.equal((await req('DELETE', `/repairs/${id}`, null, admin)).status, 400)

// dashboard
const dash = (await req('GET', '/dashboard/summary', null, owner)).data
assert.equal(dash.repairs.total, 6)
assert.equal(dash.recentRepairs.length, 5)
assert.equal(dash.recentRepairs[0].id, id) // ใหม่สุดอยู่บน

// แจ้งเตือน: เปลี่ยนสถานะ 2 ครั้งโดยแอดมิน = เจ้าของคำร้องได้ 2 รายการ คนอื่นไม่ได้
const me = async (t: string) => (await req('GET', '/users/me', null, t)).data
const [o, t] = [await me(owner), await me(tenant)]
const about = (u: typeof o, link: string) => listNotes(u).filter((n) => n.link === link)
assert.equal(about(o, `/repairs/${id}`).length, 2)
assert.equal(about(t, `/repairs/${id}`).length, 0)
markRead(o, listNotes(o).map((n) => n.id))
assert.ok(listNotes(o).every((n) => !n.unread))
assert.ok(listNotes(t).some((n) => n.unread)) // อ่านแล้วแยกตามคน

// ข่าว: เฉพาะห้องผู้รับ, ตั้งเวลายังไม่แจ้ง, แก้แบบไม่ส่งซ้ำไม่กลับเป็นยังไม่อ่าน, ลบแล้วหาย
const base = { title: 'ทดสอบ', body: 'เนื้อหา', category: 'general', urgent: false, image: '', pinned: false } as const
const n1 = await saveNews({ ...base, audience: { kind: 'floors', floors: [3] }, status: 'published' })
const link = `/dashboard#news-${n1.id}`
assert.equal(about(o, link).length, 1)
assert.equal(about(t, link).length, 0)
markRead(o, [about(o, link)[0].id])
await saveNews({ ...base, audience: { kind: 'floors', floors: [3] }, status: 'published' }, n1.id, false)
assert.equal(about(o, link)[0].unread, false)
await saveNews({ ...base, audience: { kind: 'floors', floors: [3] }, status: 'published' }, n1.id, true)
assert.equal(about(o, link)[0].unread, true)
assert.equal(about(o, link).length, 1)
await deleteNews(n1.id)
assert.equal(about(o, link).length, 0)
const later = await saveNews({ ...base, audience: { kind: 'all' }, status: 'scheduled', publishAt: new Date(Date.now() + 3_600_000).toISOString() })
assert.equal(about(o, `/dashboard#news-${later.id}`).length, 0)

console.log('mockApi: all checks passed')

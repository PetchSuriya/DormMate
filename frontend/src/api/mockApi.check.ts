// ตรวจกฎใน mockApi ตาม spec — รัน: npm run check:mock
import assert from 'node:assert/strict'
import { mockRequest } from './mockApi.ts'
import { listNotes, markRead } from './notify.ts'
import { cancelBill, closeTenantBills, issueBills, listAllBills, listMyBills, owedSummary } from './bill.ts'
import { closeTenantParcels, listAllParcels, listMyParcels, waitingCount } from './parcel.ts'
import { moveOutTenant } from './room.ts'
import { deleteNews, readNews, saveNews } from './news.ts'
import { approveSignup, createSignup, listSignups, rejectSignup, validateSignup } from './residents.ts'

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
const link = `/news/${n1.id}`
assert.equal(about(o, link).length, 1)
assert.equal(about(t, link).length, 0)
markRead(o, [about(o, link)[0].id])
await saveNews({ ...base, audience: { kind: 'floors', floors: [3] }, status: 'published' }, n1.id, false)
assert.equal(about(o, link)[0].unread, false)
await saveNews({ ...base, audience: { kind: 'floors', floors: [3] }, status: 'published' }, n1.id, true)
assert.equal(about(o, link)[0].unread, true)
assert.equal(about(o, link).length, 1)
// อ่านข่าว: นับห้องละครั้ง ล้างจุดในกระดิ่ง ห้องนอกกลุ่มผู้รับอ่านไม่ได้
await readNews(o, n1.id)
assert.equal((await readNews(o, n1.id)).readRooms, 1)
assert.equal(about(o, link)[0].unread, false)
await assert.rejects(readNews(t, n1.id))
await deleteNews(n1.id)
assert.equal(about(o, link).length, 0)
const later = await saveNews({ ...base, audience: { kind: 'all' }, status: 'scheduled', publishAt: new Date(Date.now() + 3_600_000).toISOString() })
assert.equal(about(o, `/news/${later.id}`).length, 0)
await assert.rejects(readNews(o, later.id)) // ยังไม่ถึงเวลาเผยแพร่

// สมัครสมาชิก: ตรวจข้อมูล → รออนุมัติ → เข้าระบบได้ / ไม่อนุมัติแล้วสมัครใหม่ได้
const su = { name: 'ทดสอบ สมัคร', email: 'New@Example.com', phone: '0811112222', password: 'abc12345', roomNo: '104', role: 'tenant' } as const
const tryLogin = (password = su.password as string) => req('POST', '/auth/login', { email: 'new@example.com', password })
assert.deepEqual(Object.keys(validateSignup({ name: '', email: 'x', phone: '1', password: 'abcdefgh', roomNo: '999', role: '' })).sort(), ['email', 'name', 'password', 'phone', 'role', 'roomNo'])
assert.ok(validateSignup({ ...su, email: 'OWNER@dormmate.test' }).email) // อีเมลซ้ำ ไม่สนตัวพิมพ์
const s1 = await createSignup(su)
assert.ok(!('password' in s1) && (await listSignups()).every((s) => !('password' in s)))
await assert.rejects(createSignup(su)) // ส่งซ้ำไม่ได้
assert.equal((await tryLogin()).data.error.code, 'PENDING_APPROVAL')
assert.equal((await tryLogin('wrong')).data.error.code, 'INVALID_CREDENTIALS')
await rejectSignup(s1.id, 'ข้อมูลไม่ตรง')
assert.equal((await tryLogin()).status, 401)
const s2 = await createSignup(su)
await assert.rejects(approveSignup(s2.id)) // ผู้เช่าต้องมีสัญญา
assert.equal((await tryLogin()).status, 403) // อนุมัติไม่ผ่าน บัญชียังไม่เปิด
await approveSignup(s2.id, { start: '2026-01-01', end: '2027-01-01' })
const joined = await tryLogin()
assert.equal(joined.status, 200)
assert.equal(joined.data.user.roomNo, '104')
assert.equal(joined.data.user.role, 'tenant')
assert.equal((await list(joined.data.token)).pagination.total, 0) // ไม่เห็นคำร้องคนอื่น

// ย้ายผู้เช่าออก: บัญชีเดิมปิด ผู้เช่าใหม่ไม่เห็นบิล/พัสดุ/แจ้งเตือนของคนเก่า นิติบุคคลยังเห็นครบ
const before = { bills: (await listAllBills()).length, parcels: (await listAllParcels()).length }
await moveOutTenant('412')
closeTenantBills('412', t.name)
closeTenantParcels('412', t.name)
assert.equal((await req('POST', '/auth/login', { email: t.email, password: 'password123' })).data.error.code, 'ACCOUNT_DISABLED')
assert.equal((await req('GET', '/users/me', null, tenant)).status, 401) // token เดิมใช้ไม่ได้
const s3 = await createSignup({ ...su, email: 'next@example.com', roomNo: '412' })
await approveSignup(s3.id, { start: '2026-01-01', end: '2027-01-01' })
const nu = (await req('POST', '/auth/login', { email: 'next@example.com', password: su.password })).data.user
assert.equal((await listMyBills(nu)).length, 0)
assert.equal((await listMyParcels(nu)).length + waitingCount(nu), 0)
assert.equal(owedSummary(nu).any, false)
assert.equal(listNotes(nu).length, 0)
assert.deepEqual({ bills: (await listAllBills()).length, parcels: (await listAllParcels()).length }, before)
await issueBills([{ roomNo: '412', water: 230, electric: 1500 }], { water: 18, electric: 7 }, '2099-01-01')
assert.equal((await listMyBills(nu)).length, 1) // บิลใหม่เป็นของคนใหม่
assert.equal(listNotes(nu).length, 1)
await cancelBill((await listMyBills(nu))[0].id, 'ทดสอบ')
const back = await createSignup({ ...su, email: t.email, roomNo: '202' }) // คนเดิมสมัครห้องใหม่ด้วยอีเมลเดิมได้
await approveSignup(back.id, { start: '2026-01-01', end: '2027-01-01' })
assert.equal((await req('POST', '/auth/login', { email: t.email, password: su.password })).data.user.roomNo, '202')

console.log('mockApi: all checks passed')

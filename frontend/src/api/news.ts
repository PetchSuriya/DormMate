// TODO: ประกาศข่าวยังไม่มีใน api-spec — เก็บในหน่วยความจำ (รีเฟรชแล้วหาย) รอ backend เพิ่ม endpoint
import { dropNote, listNotes, markRead, notify } from './notify.ts'
import { FLOORS, occupiedRoomsOnFloors, roomExists } from './room.ts'
import type { User } from './types.ts'

export { FLOORS }

export type NewsStatus = 'published' | 'scheduled' | 'draft'
export type NewsCategory = 'maintenance' | 'event' | 'rule' | 'general'
export type Audience = { kind: 'all' } | { kind: 'floors'; floors: number[] } | { kind: 'rooms'; rooms: string[] }

export const NEWS_STATUS_LABEL: Record<NewsStatus, string> = {
  published: 'เผยแพร่แล้ว',
  scheduled: 'ตั้งเวลาไว้',
  draft: 'ฉบับร่าง',
}
export const NEWS_CATEGORIES: NewsCategory[] = ['maintenance', 'event', 'rule', 'general']
export const NEWS_CATEGORY_LABEL: Record<NewsCategory, string> = {
  maintenance: 'แจ้งเหตุ-ซ่อมบำรุง',
  event: 'กิจกรรม',
  rule: 'ระเบียบ-ข้อบังคับ',
  general: 'ทั่วไป',
}
export const TITLE_MAX = 80
export const BODY_MAX = 1000
export const PIN_MAX = 3
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024

export const floorOf = (roomNo: string) => Math.floor(Number(roomNo) / 100)

export interface News {
  id: string
  no: string // N-0012
  title: string
  body: string
  category: NewsCategory | '' // ฉบับร่างยังไม่เลือกหมวดได้
  audience: Audience
  urgent: boolean
  image: string // URL รูป ว่าง = ไม่มีรูป
  status: NewsStatus
  publishAt: string // ISO: เวลาที่เผยแพร่แล้ว / ตั้งไว้ — ฉบับร่างเป็นค่าว่าง
  pinned: boolean
  readRooms: number
  createdAt: string
  editedAt: string // แก้ไขหลังเผยแพร่ ว่าง = ไม่เคยแก้
}

export type NewsInput = Pick<News, 'title' | 'body' | 'category' | 'audience' | 'urgent' | 'image' | 'pinned'> & {
  status: NewsStatus
  publishAt?: string // ใช้เมื่อ status = scheduled
}

export function audienceCount(a: Audience) {
  // นับห้องที่มีผู้อยู่จากทะเบียนห้อง
  if (a.kind === 'all') return occupiedRoomsOnFloors([])
  if (a.kind === 'floors') return a.floors.length ? occupiedRoomsOnFloors(a.floors) : 0
  return a.rooms.length
}

export function audienceLabel(a: Audience) {
  if (a.kind === 'all') return 'ทุกห้อง'
  if (a.kind === 'floors') return 'ชั้น ' + [...a.floors].sort((x, y) => x - y).join(', ')
  return 'ห้อง ' + a.rooms.join(', ')
}

const seesNews = (a: Audience, roomNo: string) =>
  a.kind === 'all' || (a.kind === 'floors' ? a.floors.includes(floorOf(roomNo)) : a.rooms.includes(roomNo))

// แยกเลขห้องจากช่องที่พิมพ์ คั่นด้วยจุลภาคหรือช่องว่าง
export const parseRooms = (text: string) => [...new Set(text.split(/[\s,]+/).filter(Boolean))]
export const unknownRoom = (rooms: string[]) => rooms.find((r) => !/^\d{3}$/.test(r) || !roomExists(r))

// ข้อผิดพลาดของแต่ละช่อง — ฉบับร่างตรวจแค่หัวข้อ
export type NewsField = 'title' | 'category' | 'body' | 'audience' | 'publishAt' | 'pinned'
export function validateNews(input: NewsInput, otherPinned: number, now = Date.now()) {
  const e: Partial<Record<NewsField, string>> = {}
  if (!input.title.trim()) e.title = 'กรุณาใส่หัวข้อ'
  else if (input.title.length > TITLE_MAX) e.title = `หัวข้อยาวเกิน ${TITLE_MAX} ตัวอักษร`
  if (input.pinned && otherPinned >= PIN_MAX) e.pinned = `ปักหมุดได้ไม่เกิน ${PIN_MAX} ประกาศ`
  if (input.status === 'draft') return e
  if (!input.category) e.category = 'กรุณาเลือกหมวด'
  if (!input.body.trim()) e.body = 'กรุณาใส่เนื้อหา'
  else if (input.body.length > BODY_MAX) e.body = `เนื้อหายาวเกิน ${BODY_MAX.toLocaleString()} ตัวอักษร`
  const a = input.audience
  if (a.kind === 'floors' && a.floors.length === 0) e.audience = 'กรุณาเลือกอย่างน้อย 1 ชั้น'
  if (a.kind === 'rooms') {
    const bad = unknownRoom(a.rooms)
    if (a.rooms.length === 0) e.audience = 'กรุณาใส่เลขห้องอย่างน้อย 1 ห้อง'
    else if (bad) e.audience = `ไม่พบห้อง ${bad}`
  }
  if (input.status === 'scheduled' && (!input.publishAt || new Date(input.publishAt).getTime() <= now))
    e.publishAt = 'เวลาเผยแพร่ต้องเป็นเวลาในอนาคต'
  return e
}

export const isComplete = (n: News) =>
  Object.keys(validateNews({ ...n, status: 'published' }, 0)).length === 0

// ---- ข้อมูลตัวอย่าง: วันที่อิงวันนี้ ----
const daysAgo = (d: number, hour = 9) => {
  const t = new Date()
  t.setDate(t.getDate() - d)
  t.setHours(hour, 0, 0, 0)
  return t.toISOString()
}
let seq = 6
const seed = (n: Partial<News> & Pick<News, 'title' | 'status'>): News => {
  seq += 1
  return {
    id: 'n' + seq,
    no: 'N-' + String(seq).padStart(4, '0'),
    body: '',
    category: 'general',
    audience: { kind: 'all' },
    urgent: false,
    image: '',
    publishAt: '',
    pinned: false,
    readRooms: 0,
    createdAt: n.publishAt && n.status === 'published' ? n.publishAt : daysAgo(1),
    editedAt: '',
    ...n,
  }
}

const news: News[] = [
  seed({
    title: 'ตรวจระบบดับเพลิงประจำปี',
    body: 'ช่างจะทดสอบสัญญาณเตือนไฟไหม้ทุกชั้น เสียงเตือนอาจดังเป็นช่วง ๆ ไม่ต้องอพยพ',
    category: 'maintenance', status: 'published', publishAt: daysAgo(17), readRooms: 46,
  }),
  seed({
    title: 'ระเบียบการใช้สระว่ายน้ำ (ฉบับปรับปรุง)',
    body: 'งดนำอาหารและเครื่องดื่มลงสระ เด็กอายุต่ำกว่า 12 ปีต้องมีผู้ปกครองดูแล',
    category: 'rule', status: 'draft',
  }),
  seed({
    title: 'ทำความสะอาดระเบียงชั้น 4 และ 5',
    body: 'แม่บ้านจะทำความสะอาดระเบียงทางเดิน กรุณาเก็บรองเท้าและของใช้หน้าห้องไว้ด้านใน',
    category: 'general', audience: { kind: 'floors', floors: [4, 5] }, status: 'published', publishAt: daysAgo(8), readRooms: 12,
  }),
  seed({
    title: 'งานเลี้ยงปีใหม่ลูกบ้าน 28 ธ.ค. ห้องอเนกประสงค์',
    body: 'ขอเชิญลูกบ้านทุกท่านร่วมงานเลี้ยงปีใหม่ เวลา 18:00 น. มีอาหารและจับฉลากของขวัญ',
    category: 'event', status: 'scheduled', publishAt: daysAgo(-2), pinned: true,
  }),
  seed({
    title: 'ซ่อมบำรุงลิฟต์ตัวที่ 2',
    body: 'ลิฟต์ตัวที่ 2 จะหยุดให้บริการ 09:00–16:00 น. กรุณาใช้ลิฟต์ตัวที่ 1 แทน',
    category: 'maintenance', status: 'published', publishAt: daysAgo(3), readRooms: 40,
  }),
  seed({
    title: 'งดจ่ายน้ำชั่วคราว 09:00–12:00 น.',
    body: 'การประปาจะซ่อมท่อเมนหน้าโครงการ กรุณาสำรองน้ำไว้ล่วงหน้า',
    category: 'maintenance', urgent: true, pinned: true, status: 'published', publishAt: daysAgo(1), readRooms: 31,
  }),
  seed({
    title: 'ฟิตเนสเปิดให้ใช้แล้วหลังปรับปรุง',
    body: 'เปลี่ยนลู่วิ่งใหม่ 3 เครื่องและปรับพื้นที่ยกน้ำหนักให้กว้างขึ้น เปิดทุกวัน 06:00–22:00 น.\n\nจองเวลาใช้ได้ที่เมนู "จองพื้นที่ส่วนกลาง" กรุณาสวมรองเท้ากีฬาและเช็ดเครื่องหลังใช้งาน',
    category: 'event', image: '/areas/fitness.jpg', status: 'published', publishAt: daysAgo(11), readRooms: 42,
  }),
]

// แจ้งเตือนข่าว 1 เรื่องต่อ 1 ข่าว: ตั้งเวลาไว้จะแสดงเมื่อถึงเวลา กลับเป็นฉบับร่างหรือลบแล้วแจ้งเตือนหายตาม
const noteId = (n: Pick<News, 'id'>) => 'news-' + n.id
function tellNews(n: News, edited = false) {
  if (n.status === 'draft') return dropNote(noteId(n))
  notify({
    id: noteId(n),
    kind: 'news',
    text: `${edited ? 'แก้ไขประกาศ' : n.urgent ? 'ประกาศด่วน' : 'ประกาศใหม่'}: ${n.title}`,
    link: `/news/${n.id}`,
    at: edited ? n.editedAt : n.publishAt,
    to: (u) => seesNews(n.audience, u.roomNo),
  })
}
news.forEach((n) => tellNews(n))

const sortDate = (n: News) => n.publishAt || n.createdAt
// ปักหมุดอยู่บนเสมอ แล้วเรียงใหม่สุดก่อน
const byPinnedThenNewest = (a: News, b: News) => Number(b.pinned) - Number(a.pinned) || sortDate(b).localeCompare(sortDate(a))

// ประกาศที่ตั้งเวลาไว้และถึงเวลาแล้ว: เผยแพร่ตอนอ่าน (backend จริงใช้ตัวตั้งเวลา)
function publishDue(now = Date.now()) {
  for (const n of news) if (n.status === 'scheduled' && new Date(n.publishAt).getTime() <= now) n.status = 'published'
}

function find(id: string) {
  const n = news.find((x) => x.id === id)
  if (!n) throw new Error('ไม่พบประกาศนี้')
  return n
}
// จำนวนที่ปักหมุดอยู่ ไม่นับประกาศ exceptId (ใช้ตอนแก้ไขประกาศนั้นเอง)
export const pinnedCount = (exceptId?: string) => news.filter((n) => n.pinned && n.id !== exceptId).length

export async function listNews(): Promise<News[]> {
  publishDue()
  return structuredClone(news).sort(byPinnedThenNewest)
}

export async function getNews(id: string): Promise<News> {
  publishDue()
  return structuredClone(find(id))
}

// resend: แก้ประกาศที่เผยแพร่แล้วจะแจ้งเตือนลูกบ้านซ้ำหรือไม่
// สร้างใหม่ (ไม่มี id) หรือแก้ไข — แก้ประกาศที่เผยแพร่แล้วจะคงสถานะและเวลาเผยแพร่เดิม
export async function saveNews(input: NewsInput, id?: string, resend = true): Promise<News> {
  const old = id ? find(id) : undefined
  const status = old?.status === 'published' ? 'published' : input.status
  const errors = validateNews({ ...input, status }, pinnedCount(id))
  const first = Object.values(errors)[0]
  if (first) throw new Error(first)

  const now = new Date().toISOString()
  const fields = {
    title: input.title.trim(),
    body: input.body.trim(),
    category: input.category,
    audience: input.audience,
    urgent: input.urgent,
    image: input.image,
    pinned: input.pinned,
  }
  if (old) {
    Object.assign(old, fields)
    if (old.status === 'published') {
      old.editedAt = now
      if (resend) tellNews(old, true)
    } else {
      old.status = status
      old.publishAt = status === 'published' ? now : status === 'scheduled' ? new Date(input.publishAt!).toISOString() : ''
      tellNews(old)
    }
    return structuredClone(old)
  }
  seq += 1
  const n: News = {
    ...fields,
    id: 'n' + seq,
    no: 'N-' + String(seq).padStart(4, '0'),
    status,
    publishAt: status === 'published' ? now : status === 'scheduled' ? new Date(input.publishAt!).toISOString() : '',
    readRooms: 0,
    createdAt: now,
    editedAt: '',
  }
  news.push(n)
  tellNews(n)
  return structuredClone(n)
}

export async function publishDraft(id: string): Promise<News> {
  const n = find(id)
  if (n.status !== 'draft') throw new Error('ประกาศนี้ไม่ใช่ฉบับร่าง')
  if (!isComplete(n)) throw new Error('ฉบับร่างยังกรอกไม่ครบ')
  n.status = 'published'
  n.publishAt = new Date().toISOString()
  tellNews(n)
  return structuredClone(n)
}

export async function setPinned(id: string, pinned: boolean): Promise<News> {
  const n = find(id)
  if (pinned && pinnedCount(id) >= PIN_MAX) throw new Error(`ปักหมุดได้ไม่เกิน ${PIN_MAX} ประกาศ`)
  n.pinned = pinned
  return structuredClone(n)
}

export async function deleteNews(id: string): Promise<void> {
  news.splice(news.indexOf(find(id)), 1)
  dropNote(noteId({ id }))
}

// ฝั่งลูกบ้าน: เฉพาะที่เผยแพร่แล้วและส่งถึงห้องนี้ — ด่วนขึ้นก่อน แล้วปักหมุด แล้วใหม่สุด
export async function listResidentNews(roomNo: string): Promise<News[]> {
  publishDue()
  return structuredClone(news.filter((n) => n.status === 'published' && seesNews(n.audience, roomNo))).sort(
    (a, b) => Number(b.urgent) - Number(a.urgent) || byPinnedThenNewest(a, b),
  )
}

// ข่าวที่ผู้ใช้ยังไม่อ่าน ใช้สถานะเดียวกับกระดิ่ง จะได้ตรงกันเสมอ
export function unreadNewsIds(user: User) {
  const unread = new Set(listNotes(user).filter((x) => x.unread).map((x) => x.id))
  return news.filter((n) => unread.has(noteId(n))).map((n) => n.id)
}

// ห้องที่เปิดอ่านแต่ละข่าวแล้ว นับห้องละครั้ง
const readBy = new Map<string, Set<string>>()

// เปิดอ่านข่าว: นับยอดอ่านให้นิติบุคคล และทำเครื่องหมายว่าอ่านแล้วในกระดิ่ง
export async function readNews(user: User, id: string): Promise<News> {
  publishDue()
  const n = news.find((x) => x.id === id && x.status === 'published' && seesNews(x.audience, user.roomNo))
  if (!n) throw new Error('ไม่พบประกาศนี้ อาจถูกลบไปแล้ว')
  const rooms = readBy.get(id) ?? new Set()
  readBy.set(id, rooms)
  if (!rooms.has(user.roomNo)) {
    rooms.add(user.roomNo)
    n.readRooms = Math.min(n.readRooms + 1, audienceCount(n.audience))
  }
  markRead(user, [noteId(n)])
  return structuredClone(n)
}

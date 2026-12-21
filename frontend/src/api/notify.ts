// TODO: การแจ้งเตือนยังไม่มีใน api-spec — เก็บในหน่วยความจำ (รีเฟรชแล้วกลับค่าเดิม) รอ backend เพิ่ม endpoint
// ไฟล์บิล พัสดุ การจอง ข่าว ห้อง และแจ้งซ่อม เรียก notify() ตอนนิติบุคคลทำรายการ
import { isSampleUser } from './mode.ts'
import type { User } from './types.ts'

export type NoteKind = 'bill' | 'parcel' | 'booking' | 'repair' | 'news' | 'room'

interface NoteInput {
  id?: string // ใส่เมื่อเรื่องเดียวกันควรมีแจ้งเตือนเดียว (ข่าว) ของใหม่แทนของเดิม
  kind: NoteKind
  text: string
  link: string
  at?: string // ISO ไม่ใส่ = ตอนนี้ เป็นอนาคตได้ (ข่าวตั้งเวลา) ถึงเวลาแล้วค่อยแสดง
  to: (u: User) => boolean // เช็กผู้รับตอนอ่าน ห้องเปลี่ยนเลขแล้วแจ้งเตือนจึงยังตามไปถูก
}

export interface Note {
  id: string
  kind: NoteKind
  text: string
  link: string
  at: string
  unread: boolean
}

type Stored = Required<NoteInput> & { readBy: Set<string> }

const MAX_SHOWN = 20
let notes: Stored[] = []
let seq = 0
// ข้อมูลตัวอย่างที่เก่ากว่า 3 วัน ถือว่าอ่านแล้ว
const readBefore = new Date(Date.now() - 3 * 86_400_000).toISOString()

// ให้กระดิ่งวาดใหม่ทันทีเมื่อมีแจ้งเตือนเพิ่ม ถูกลบ หรืออ่านจากหน้าอื่น (useSyncExternalStore)
let version = 0
const listeners = new Set<() => void>()
export const notesVersion = () => version
export function subscribeNotes(fn: () => void) {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
function changed() {
  version += 1
  listeners.forEach((fn) => fn())
}

export function dropNote(id: string) {
  notes = notes.filter((n) => n.id !== id)
  changed()
}

export function notify(input: NoteInput) {
  seq += 1
  const id = input.id ?? 'note' + seq
  dropNote(id)
  notes.unshift({ ...input, id, at: new Date(input.at ?? Date.now()).toISOString(), readBy: new Set() })
  changed()
}

export function listNotes(user: User): Note[] {
  const now = new Date().toISOString()
  // ผู้อยู่ใหม่ไม่เห็นแจ้งเตือนก่อนเปิดบัญชี ยกเว้นบัญชีทดสอบของ backend ที่วันเปิดบัญชีคือวันที่รัน seed
  const joined = isSampleUser(user) ? 0 : Date.parse(user.createdAt)
  return notes
    .filter((n) => n.at <= now && Date.parse(n.at) >= joined && n.to(user))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, MAX_SHOWN)
    .map(({ id, kind, text, link, at, readBy }) => ({ id, kind, text, link, at, unread: at > readBefore && !readBy.has(user.id) }))
}

export function markRead(user: User, ids: string[]) {
  for (const n of notes) if (ids.includes(n.id)) n.readBy.add(user.id)
  changed()
}

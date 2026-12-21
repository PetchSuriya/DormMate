// เลขคำร้องสั้น ๆ ให้คนอ่าน — id จริงเป็น ObjectId 24 ตัว
export const repairNo = (id: string) => '#' + id.slice(-6).toUpperCase()

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// "5 นาทีที่แล้ว" / "เมื่อวาน" / "3 วันที่แล้ว" เกินสัปดาห์แสดงเป็นวันที่
export function timeAgo(iso: string) {
  const days = Math.round((Date.parse(localDate()) - Date.parse(toDay(new Date(iso)))) / 86_400_000)
  if (days > 7) return formatDate(iso)
  if (days > 0) return days === 1 ? 'เมื่อวาน' : `${days} วันที่แล้ว`
  const min = Math.floor((Date.now() - Date.parse(iso)) / 60_000)
  return min < 1 ? 'เมื่อสักครู่' : min < 60 ? `${min} นาทีที่แล้ว` : `${Math.floor(min / 60)} ชั่วโมงที่แล้ว`
}

// วันที่ตามเวลาเครื่อง (YYYY-MM-DD) ห่างจากวันนี้ n วัน — ไม่ใช้ toISOString เพราะเป็นเวลา UTC วันจะเลื่อนช่วงเช้ามืด
export function localDate(dayOffset = 0) {
  const d = new Date()
  d.setDate(d.getDate() + dayOffset)
  return toDay(d)
}

const parseDay = (day: string) => new Date(day + 'T00:00') // ไม่มี Z = เวลาเครื่อง
export const toDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// เลื่อนวันที่ (YYYY-MM-DD) ไป n วัน
export function addDays(day: string, n: number) {
  const d = parseDay(day)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

// "พรุ่งนี้ · วันอังคารที่ 22 ธันวาคม"
export function dayLabel(day: string) {
  const near = { [localDate(-1)]: 'เมื่อวาน', [localDate(0)]: 'วันนี้', [localDate(1)]: 'พรุ่งนี้' }[day]
  const full = parseDay(day).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' })
  return near ? `${near} · ${full}` : full
}

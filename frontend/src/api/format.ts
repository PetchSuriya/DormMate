// เลขคำร้องสั้น ๆ ให้คนอ่าน — id จริงเป็น ObjectId 24 ตัว
export const repairNo = (id: string) => '#' + id.slice(-6).toUpperCase()

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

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

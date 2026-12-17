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
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

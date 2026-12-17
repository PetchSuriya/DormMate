// เลขคำร้องสั้น ๆ ให้คนอ่าน — id จริงเป็น ObjectId 24 ตัว
export const repairNo = (id: string) => '#' + id.slice(-6).toUpperCase()

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

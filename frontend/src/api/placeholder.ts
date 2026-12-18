import { localDate } from './format.ts'

// TODO: ยังไม่มีใน api-spec — ข้อมูลตัวอย่าง รอ backend เพิ่ม endpoint
export const PLACEHOLDER = {
  news: [
    { id: 'n1', kind: 'urgent', tag: 'ด่วน · น้ำ/ไฟดับ', postedAt: localDate(0), text: 'งดจ่ายน้ำ 20 ธ.ค. 09:00–15:00 น.', readRooms: 31 },
    { id: 'n2', kind: 'maintenance', tag: 'ซ่อมบำรุง', postedAt: localDate(-2), text: 'ปิดสระว่ายน้ำ 23–25 ธ.ค.', readRooms: 42 },
    { id: 'n3', kind: 'event', tag: 'กิจกรรม', postedAt: localDate(-3), text: 'งานปีใหม่ลูกบ้าน 30 ธ.ค. ที่ล็อบบี้', readRooms: 45 },
  ],
  // ฝั่งแอดมิน: ห้องที่มีผู้อยู่ / ห้องทั้งหมด
  occupancy: { occupied: 48, total: 60 },
  notifications: [
    { id: 'a1', kind: 'parcel' as const, unread: true, text: 'พัสดุมาถึงแล้ว 1 ชิ้น', when: '10 นาทีที่แล้ว', to: '/parcels' },
    { id: 'a2', kind: 'repair' as const, unread: true, text: 'คำร้อง "แอร์ไม่เย็น" เปลี่ยนเป็นกำลังดำเนินการ', when: 'เมื่อวาน', to: '/repairs' },
    { id: 'a3', kind: 'booking' as const, unread: false, text: 'จองฟิตเนส 18 ธ.ค. สำเร็จ', when: '2 วันที่แล้ว', to: '/bookings' },
  ],
}

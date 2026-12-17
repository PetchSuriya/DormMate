// TODO: ยังไม่มีใน api-spec — ข้อมูลตัวอย่าง รอ backend เพิ่ม endpoint
export const PLACEHOLDER = {
  room: { floor: 12, size: '35 ตร.ม.', rent: '12,000 บาท/เดือน', ownerName: 'คุณสมชาย', contractDaysLeft: 142 },
  parcelsWaiting: 1,
  bookings: [
    { id: 'b1', day: 18, month: 'ธ.ค.', place: 'ฟิตเนส', time: '18:00–19:00' },
    { id: 'b2', day: 22, month: 'ธ.ค.', place: 'ห้องประชุม ชั้น 2', time: '13:00–15:00' },
  ],
  news: [
    { id: 'n1', tag: 'ด่วน · น้ำ/ไฟดับ', urgent: true, text: 'งดจ่ายน้ำ 20 ธ.ค. 09:00–15:00 น.' },
    { id: 'n2', tag: 'ซ่อมบำรุง', urgent: false, text: 'ปิดสระว่ายน้ำ 23–25 ธ.ค.' },
    { id: 'n3', tag: 'กิจกรรม', urgent: false, text: 'งานปีใหม่ลูกบ้าน 30 ธ.ค. ที่ล็อบบี้' },
  ],
  notifications: [
    { id: 'a1', unread: true, text: 'พัสดุมาถึงแล้ว 1 ชิ้น', when: '10 นาทีที่แล้ว' },
    { id: 'a2', unread: true, text: 'คำร้อง "แอร์ไม่เย็น" เปลี่ยนเป็นกำลังดำเนินการ', when: 'เมื่อวาน' },
    { id: 'a3', unread: false, text: 'จองฟิตเนส 18 ธ.ค. สำเร็จ', when: '2 วันที่แล้ว' },
  ],
}

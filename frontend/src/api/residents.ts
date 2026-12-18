// TODO: ยังไม่มีใน api-spec — ทะเบียนห้องตัวอย่าง ใช้เช็กเลขห้องตอนนิติบุคคลบันทึกพัสดุ รอ backend เพิ่ม endpoint
export interface RoomResident {
  roomNo: string
  name: string
}

export const ROOM_RESIDENTS: RoomResident[] = [
  { roomNo: '109', name: 'อรอุมา พงษ์ไทย' },
  { roomNo: '217', name: 'กานดา ศรีสุข' },
  { roomNo: '305', name: 'สมชาย ใจดี' },
  { roomNo: '412', name: 'สมหญิง รักสงบ' },
  { roomNo: '508', name: 'ประวิทย์ แสงดี' },
  { roomNo: '603', name: 'ธนพล วงศ์ใหญ่' },
]

export const findResident = (roomNo: string) => ROOM_RESIDENTS.find((r) => r.roomNo === roomNo)

import { isOverdue, type Bill } from '../api/bill.ts'

// ใช้สีป้ายสถานะชุดเดียวกับแจ้งซ่อม (Repairs.css)
export default function BillStatus({ bill }: { bill: Bill }) {
  if (isOverdue(bill)) return <span className="rp-status bl-overdue">เกินกำหนด</span>
  if (bill.status === 'unpaid') return <span className="rp-status is-pending">รอชำระ</span>
  if (bill.status === 'cancelled') return <span className="rp-status is-cancelled">ยกเลิกแล้ว</span>
  if (bill.status === 'checking') return <span className="rp-status is-in_progress">รอตรวจสลิป</span>
  return <span className="rp-status is-done">ชำระแล้ว</span>
}

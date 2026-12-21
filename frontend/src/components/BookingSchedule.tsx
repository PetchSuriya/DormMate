import { Link } from 'react-router-dom'
import { AREAS, BOOKING_STATUS_LABEL, SLOT_HOURS, slotLabel, type Booking } from '../api/booking.ts'
import { addDays, dayLabel, localDate } from '../api/format.ts'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'
import './BookingSchedule.css'

// ช่วงเวลาทั้งหมดของตึก: ตั้งแต่พื้นที่แรกเปิดจนพื้นที่สุดท้ายปิด
const OPEN = Math.min(...AREAS.map((a) => a.openHour))
const CLOSE = Math.max(...AREAS.map((a) => a.closeHour))
const HOURS = Array.from({ length: (CLOSE - OPEN) / SLOT_HOURS }, (_, i) => OPEN + i * SLOT_HOURS)
const pad = (h: number) => String(h).padStart(2, '0')

interface Props {
  bookings: Booking[]
  date: string
  onDate: (date: string) => void
  focusArea: string // พื้นที่ที่กำลังดู ('' = ทุกพื้นที่) — จอกว้างแถวอื่นจางลง มือถือซ่อนแถวอื่น
  selectedId?: string
}

// ตารางเวลาของวัน: แถว = พื้นที่, คอลัมน์ = ช่วงเวลา, เลขในช่อง = ห้องที่จอง กดเพื่อเปิดการจองนั้น
export default function BookingSchedule({ bookings, date, onDate, focusArea, selectedId }: Props) {
  const ofDay = bookings.filter((b) => b.date === date && b.status !== 'rejected' && b.status !== 'cancelled')
  const today = localDate(0)

  return (
    <div className="bs">
      <div className="bs-head">
        <div>
          <h2>ตารางเวลา</h2>
          <p className="db-muted" aria-live="polite">{dayLabel(date)}</p>
        </div>
        <div className="bs-nav">
          {date !== today && <button type="button" className="bs-today" onClick={() => onDate(today)}>วันนี้</button>}
          <button type="button" className="bs-step" aria-label="วันก่อนหน้า" onClick={() => onDate(addDays(date, -1))}><Icon d={ICON.back} /></button>
          <button type="button" className="bs-step" aria-label="วันถัดไป" onClick={() => onDate(addDays(date, 1))}><Icon d={ICON.next} /></button>
        </div>
      </div>

      <table className="bs-table">
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">พื้นที่</span></th>
            {HOURS.map((h) => (
              <th key={h} scope="col"><span aria-hidden="true">{pad(h)}</span><span className="sr-only">{slotLabel(h)}</span></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {AREAS.map((a) => (
            <tr key={a.id} className={focusArea && focusArea !== a.id ? 'is-other' : undefined}>
              <th scope="row">{a.name}</th>
              {HOURS.map((h) => {
                if (h < a.openHour || h + SLOT_HOURS > a.closeHour) return <td key={h} className="is-closed"><span className="sr-only">ปิด</span></td>
                const here = ofDay.filter((b) => b.areaId === a.id && b.startHour === h)
                return (
                  <td key={h}>
                    {here.length === 0 && <span className="sr-only">ว่าง</span>}
                    {here.map((b) => (
                      <Link
                        key={b.id}
                        to={`/admin/bookings/${b.id}`}
                        className={`bs-slot is-${b.status}`}
                        aria-current={b.id === selectedId ? 'true' : undefined}
                        aria-label={`${b.no} ห้อง ${b.roomNo} ${BOOKING_STATUS_LABEL[b.status]}`}
                        title={`${b.no} · ห้อง ${b.roomNo} · ${slotLabel(h)} น. · ${BOOKING_STATUS_LABEL[b.status]}`}
                      >
                        {b.roomNo}
                      </Link>
                    ))}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="bs-legend">
        <li><span className="bs-key is-confirmed" />ยืนยันแล้ว</li>
        <li><span className="bs-key is-pending" />รออนุมัติ</li>
        <li><span className="bs-key is-closed" />ปิด</li>
        <li className="db-muted">เลขในช่องคือเลขห้อง</li>
      </ul>
    </div>
  )
}

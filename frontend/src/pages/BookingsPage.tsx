import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import {
  AREAS,
  BOOKING_STATUS_LABEL,
  findArea,
  listMyBookings,
  openLabel,
  slotLabel,
  todaySlots,
  type Booking,
} from '../api/booking.ts'
import { formatDate } from '../api/format.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import Toast from '../components/Toast.tsx'
import '../components/CategoryIcon.css'
import './Repairs.css'
import './Booking.css'

export default function BookingsPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [mine, setMine] = useState<Booking[] | null>(null)
  const [error, setError] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  // การจองที่เพิ่งส่งจากหน้าจอง (ส่งมาทาง router state) ใช้แสดงแถบแจ้งเตือนและไฮไลต์แถว
  const [justBooked] = useState<Booking | null>(() => (location.state as { justBooked?: Booking } | null)?.justBooked ?? null)
  const [toastOpen, setToastOpen] = useState(justBooked !== null)
  const closeToast = useCallback(() => setToastOpen(false), [])

  // ล้าง state ออกจากประวัติ กดรีเฟรชแล้วจะได้ไม่ขึ้นแจ้งเตือนซ้ำ
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, navigate])

  useEffect(() => {
    listMyBookings(user)
      .then(setMine)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดการจองไม่สำเร็จ'))
  }, [user])

  return (
    <>
      <header className="db-top">
        <div>
          <h1>จองพื้นที่ส่วนกลาง</h1>
          <p className="db-muted">เลือกพื้นที่เพื่อจอง</p>
        </div>
        <Link to="/bookings/new" className="db-btn db-btn-primary db-fab"><span aria-hidden="true">+</span><span className="db-fab-text">จองพื้นที่</span></Link>
      </header>

      <ul className="bk-areas">
        {AREAS.map((a) => {
          const slots = todaySlots(a)
          const free = slots.filter((s) => s.state === 'free')
          return (
            <li key={a.id}>
              <Link to={`/bookings/new?area=${a.id}`} className={a.image ? 'db-card bk-area has-img' : 'db-card bk-area'}>
                {a.image && <img className="bk-area-img" src={a.image} alt="" loading="lazy" />}
                <div className="bk-area-glass">
                  <h2>{a.name}</h2>
                  <ul className="bk-area-chips">
                    <li><Icon d={ICON.room} />ชั้น {a.floor}</li>
                    <li><Icon d={ICON.user} />{a.capacity} คน</li>
                    <li><Icon d={ICON.clock} /><span className="sr-only">เปิด </span>{openLabel(a)}</li>
                  </ul>
                  <div className="bk-today">
                    <div className="bk-bar" role="img" aria-label={`วันนี้ว่าง ${free.length} จาก ${slots.length} ช่วง`}>
                      {slots.map((s) => (
                        <span key={s.start} className={`bk-bar-seg is-${s.state}`} />
                      ))}
                    </div>
                    <p className={free.length > 0 ? 'bk-next' : 'bk-next is-full'}>
                      {free.length > 0 ? <span>ว่างถัดไป <strong>{slotLabel(free[0].start)}</strong></span> : 'วันนี้ไม่มีช่วงว่างแล้ว'}
                      {free.length > 0 && <span className="bk-next-count">ว่าง {free.length} ช่วง</span>}
                    </p>
                  </div>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>

      <h2 className="bk-section">การจองของฉัน</h2>
      {error ? (
        <p role="alert">{error}</p>
      ) : !mine ? (
        <p>กำลังโหลด…</p>
      ) : mine.length === 0 ? (
        <div className="db-card rp-empty">
          <p>ยังไม่มีการจอง</p>
          <p className="db-muted">เลือกพื้นที่ด้านบนเพื่อจองครั้งแรก</p>
        </div>
      ) : (
        <ul className="db-card rp-list bk-list">
          {mine.map((b) => (
            <li key={b.id}>
              <Link to={`/bookings/${b.id}`} className={`rp-row is-${b.status}${b.id === justBooked?.id ? ' is-new' : ''}`}>
                <span className={`cat-icon bk-icon is-${b.status}`} aria-hidden="true"><Icon d={ICON.calendar} /></span>
                <span className="rp-row-body">
                  <span className="rp-row-title">{findArea(b.areaId)?.name}</span>
                  <span className="rp-row-meta">{b.people} คน · {b.no}</span>
                </span>
                <span className="rp-row-side">
                  <span className="rp-row-date">{formatDate(b.date)} · {slotLabel(b.startHour)} น.</span>
                  <span><span className={`bk-status is-${b.status}`}>{BOOKING_STATUS_LABEL[b.status]}</span></span>
                </span>
                <span className="rp-row-go"><Icon d={ICON.next} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {toastOpen && justBooked && (
        <Toast onClose={closeToast}>
          <p><strong>ส่งคำขอจองแล้ว</strong> · {justBooked.no}</p>
          <p className="ts-sub">
            {findArea(justBooked.areaId)?.name} {formatDate(justBooked.date)} {slotLabel(justBooked.startHour)} น. นิติบุคคลจะยืนยันภายใน 24 ชั่วโมง{' '}
            <Link to={`/bookings/${justBooked.id}`}>ดูการจอง</Link>
          </p>
        </Toast>
      )}
    </>
  )
}

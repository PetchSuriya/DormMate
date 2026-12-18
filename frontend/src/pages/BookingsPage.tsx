import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import {
  AREAS,
  BOOKING_STATUS_LABEL,
  findArea,
  freeSlotsToday,
  listMyBookings,
  openLabel,
  slotLabel,
  type Booking,
} from '../api/booking.ts'
import { formatDate } from '../api/format.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import '../components/CategoryIcon.css'
import './Repairs.css'
import './Booking.css'

export default function BookingsPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [mine, setMine] = useState<Booking[] | null>(null)
  const [error, setError] = useState('')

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
          const free = freeSlotsToday(a)
          return (
            <li key={a.id}>
              <Link to={`/bookings/new?area=${a.id}`} className="db-card bk-area">
                <h2>{a.name}</h2>
                <dl className="bk-area-facts">
                  <div><dt>ชั้น</dt><dd>{a.floor}</dd></div>
                  <div><dt>สูงสุด</dt><dd>{a.capacity} คน</dd></div>
                  <div><dt>เปิด</dt><dd>{openLabel(a)}</dd></div>
                </dl>
                <p className={free > 0 ? 'bk-free' : 'bk-free is-full'}>
                  {free > 0 ? `วันนี้ว่าง ${free} ช่วง` : 'วันนี้ไม่มีช่วงว่างแล้ว'}
                </p>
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
              <Link to={`/bookings/${b.id}`} className={`rp-row is-${b.status}`}>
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
    </>
  )
}

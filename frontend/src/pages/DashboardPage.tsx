import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { getDashboardSummary } from '../api/api.ts'
import { PLACEHOLDER } from '../api/placeholder.ts'
import { waitingCount } from '../api/parcel.ts'
import { findArea, listMyBookings, slotLabel, type Booking } from '../api/booking.ts'
import { localDate } from '../api/format.ts'
import { contractInfo, formatBaht, getMyRoom, type Room } from '../api/room.ts'
import { STATUS_LABEL, type DashboardSummary } from '../api/types.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import { ROLE_LABEL } from '../components/ResidentLayout.tsx'
import './DashboardPage.css'

export default function DashboardPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [room, setRoom] = useState<Room | null>(null)
  const [bookings, setBookings] = useState<Booking[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getDashboardSummary(), getMyRoom(user), listMyBookings(user)])
      .then(([sum, r, bk]) => {
        setSummary(sum)
        setRoom(r)
        // ที่จะถึง = ยังไม่ผ่าน และยังมีผล เรียงใกล้สุดก่อน
        setBookings(bk.filter((b) => b.date >= localDate(0) && (b.status === 'pending' || b.status === 'confirmed')).reverse().slice(0, 3))
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ'))
  }, [user])

  if (error) return <p role="alert">{error}</p>
  if (!summary || !room) return <p>กำลังโหลด…</p>

  const parcelsWaiting = waitingCount(user)
  const unread = PLACEHOLDER.notifications.filter((n) => n.unread).length
  const recent = summary.recentRepairs.filter((r) => r.status === 'pending' || r.status === 'in_progress').slice(0, 3)

  return (
    <>
      <header className="db-top">
        <div>
          <h1>สวัสดี คุณ{user.name.split(' ')[0]}</h1>
          <p className="db-muted">ห้อง {user.roomNo} · ชั้น {room.floor} · {ROLE_LABEL[user.role]}</p>
        </div>
        <div className="db-actions">
          <button type="button" className="db-bell" aria-label={`การแจ้งเตือน ยังไม่อ่าน ${unread} รายการ`}>
            <Icon d={ICON.bell} />{unread > 0 && <span className="db-dot" />}
          </button>
          <Link to="/repairs/new" className="db-btn db-btn-primary">+ แจ้งซ่อม</Link>
          <Link to="/bookings" className="db-btn">จองพื้นที่</Link>
        </div>
      </header>

      {parcelsWaiting > 0 && (
        <div className="db-alert" role="status">
          <span>พัสดุมาถึงแล้ว {parcelsWaiting} ชิ้น รับได้ที่สำนักงานนิติบุคคล</span>
          <Link to="/parcels">ดูพัสดุ</Link>
        </div>
      )}

      <div className="db-grid">
        <section className="db-card">
          <div className="db-card-head"><h2>ห้องของฉัน</h2><Link to="/room">ดูข้อมูลห้อง</Link></div>
          <p className="db-room-no">{user.roomNo}</p>
          <dl className="db-facts">
            <div><dt>ชั้น / ขนาด</dt><dd>{room.floor} · {room.size} ตร.ม.</dd></div>
            <div><dt>ค่าเช่า</dt><dd>{formatBaht(room.rent)}</dd></div>
            <div><dt>เจ้าของห้อง</dt><dd>{user.role === 'owner' ? 'คุณ (เจ้าของห้อง)' : room.owner.name}</dd></div>
            <div><dt>สัญญาเหลือ</dt><dd>{room.contract ? `${Math.max(0, contractInfo(room.contract).daysLeft)} วัน` : '—'}</dd></div>
          </dl>
        </section>

        <section className="db-card">
          <div className="db-card-head"><h2>คำร้องแจ้งซ่อม</h2><Link to="/repairs">ดูทั้งหมด</Link></div>
          <ul className="db-counts">
            <li className="is-pending"><strong>{summary.repairs.pending}</strong>{STATUS_LABEL.pending}</li>
            <li className="is-progress"><strong>{summary.repairs.inProgress}</strong>{STATUS_LABEL.in_progress}</li>
            <li className="is-done"><strong>{summary.repairs.done}</strong>{STATUS_LABEL.done}</li>
          </ul>
          {recent.length === 0 ? (
            <p className="db-muted">ไม่มีคำร้องที่ค้างอยู่</p>
          ) : (
            <ul className="db-rows">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link to={`/repairs/${r.id}`}>{r.title}</Link>
                  <span className="db-muted">{STATUS_LABEL[r.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="db-card">
          <div className="db-card-head"><h2>การจองที่จะถึง</h2><Link to="/bookings">การจองของฉัน</Link></div>
          {bookings.length === 0 ? (
            <p className="db-muted">ยังไม่มีการจอง</p>
          ) : (
            <ul className="db-bookings">
              {bookings.map((b) => (
                <li key={b.id}>
                  <span className="db-date"><strong>{Number(b.date.slice(8))}</strong>{new Date(b.date).toLocaleDateString('th-TH', { month: 'short' })}</span>
                  <Link to={`/bookings/${b.id}`}>{findArea(b.areaId)?.name}<br /><span className="db-muted">{slotLabel(b.startHour)}</span></Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="db-card">
          <h2>ข่าวจากนิติบุคคล</h2>
          <ul className="db-news">
            {PLACEHOLDER.news.map((n) => (
              <li key={n.id}>
                <span className={n.urgent ? 'db-tag is-urgent' : 'db-tag'}>{n.tag}</span>
                <p>{n.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="db-card db-wide">
          <h2>การแจ้งเตือน</h2>
          <ul className="db-notes">
            {PLACEHOLDER.notifications.map((n) => (
              <li key={n.id} className={n.unread ? 'is-unread' : undefined}>
                <p>{n.text}</p>
                <span className="db-muted">{n.when}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}

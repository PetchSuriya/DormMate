import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { getDashboardSummary } from '../api/api.ts'
import { PLACEHOLDER } from '../api/placeholder.ts'
import { STATUS_LABEL, type DashboardSummary, type User } from '../api/types.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import { ROLE_LABEL } from '../components/ResidentLayout.tsx'
import './DashboardPage.css'

export default function DashboardPage() {
  const user = useOutletContext<User>()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getDashboardSummary()
      .then(setSummary)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ'))
  }, [])

  if (error) return <p role="alert">{error}</p>
  if (!summary) return <p>กำลังโหลด…</p>

  const { room } = PLACEHOLDER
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

      {PLACEHOLDER.parcelsWaiting > 0 && (
        <div className="db-alert" role="status">
          <span>พัสดุมาถึงแล้ว {PLACEHOLDER.parcelsWaiting} ชิ้น รับได้ที่สำนักงานนิติบุคคล</span>
          <Link to="/parcels">ดูพัสดุ</Link>
        </div>
      )}

      <div className="db-grid">
        <section className="db-card">
          <div className="db-card-head"><h2>ห้องของฉัน</h2><Link to="/room">ดูข้อมูลห้อง</Link></div>
          <p className="db-room-no">{user.roomNo}</p>
          <dl className="db-facts">
            <div><dt>ชั้น / ขนาด</dt><dd>{room.floor} · {room.size}</dd></div>
            <div><dt>ค่าเช่า</dt><dd>{room.rent}</dd></div>
            <div><dt>เจ้าของห้อง</dt><dd>{user.role === 'owner' ? 'คุณ (เจ้าของห้อง)' : room.ownerName}</dd></div>
            <div><dt>สัญญาเหลือ</dt><dd>{room.contractDaysLeft} วัน</dd></div>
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
          {PLACEHOLDER.bookings.length === 0 ? (
            <p className="db-muted">ยังไม่มีการจอง</p>
          ) : (
            <ul className="db-bookings">
              {PLACEHOLDER.bookings.map((b) => (
                <li key={b.id}>
                  <span className="db-date"><strong>{b.day}</strong>{b.month}</span>
                  <span>{b.place}<br /><span className="db-muted">{b.time}</span></span>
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

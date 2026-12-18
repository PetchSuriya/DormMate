import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDashboardSummary } from '../api/api.ts'
import { BOOKING_STATUS_LABEL, findArea, listPendingBookings, slotLabel, type Booking } from '../api/booking.ts'
import { formatDate, repairNo } from '../api/format.ts'
import { OVERDUE_DAYS, daysWaiting, listAllParcels, type Parcel } from '../api/parcel.ts'
import { PLACEHOLDER } from '../api/placeholder.ts'
import { NEWS_CATEGORY_LABEL, audienceCount, listNews, type News } from '../api/news.ts'
import { CATEGORY_LABEL, STATUS_LABEL, type DashboardSummary } from '../api/types.ts'
import CategoryIcon from '../components/CategoryIcon.tsx'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Booking.css'
import './Admin.css'

const today = new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [parcels, setParcels] = useState<Parcel[] | null>(null)
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [news, setNews] = useState<News[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getDashboardSummary(), listAllParcels(), listPendingBookings(), listNews()])
      .then(([s, p, b, n]) => {
        setSummary(s)
        setParcels(p)
        setBookings(b)
        // ข่าวที่เผยแพร่แล้ว 3 อันล่าสุด
        setNews(n.filter((x) => x.status === 'published').sort((x, y) => y.publishAt.localeCompare(x.publishAt)).slice(0, 3))
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ'))
  }, [])

  if (error) return <p role="alert">{error}</p>
  if (!summary || !parcels || !bookings || !news) return <p>กำลังโหลด…</p>

  const waiting = parcels.filter((p) => p.status === 'waiting')
  const overdue = waiting.filter((p) => daysWaiting(p) > OVERDUE_DAYS)
  const { occupied, total } = PLACEHOLDER.occupancy

  const stats = [
    { to: '/admin/repairs', icon: ICON.repair, value: summary.repairs.pending, label: 'คำร้องรอดำเนินการ', tone: 'repair' },
    { to: '/admin/parcels', icon: ICON.parcel, value: waiting.length, label: 'พัสดุรอรับ', tone: 'parcel' },
    { to: '/admin/bookings', icon: ICON.calendar, value: bookings.length, label: 'การจองรออนุมัติ', tone: 'booking' },
  ]

  return (
    <>
      <header className="db-top">
        <div>
          <h1>ภาพรวมวันนี้</h1>
          <p className="db-muted">{today}</p>
        </div>
        <div className="db-actions">
          <Link to="/admin/parcels/new" className="db-btn db-btn-primary">+ บันทึกพัสดุใหม่</Link>
          <Link to="/admin/news/new" className="db-btn">ประกาศข่าว</Link>
        </div>
      </header>

      <ul className="ad-stats">
        {stats.map((s) => (
          <li key={s.to}>
            <Link to={s.to} className={`db-card ad-stat is-${s.tone}`}>
              <span className="ad-stat-icon" aria-hidden="true"><Icon d={s.icon} /></span>
              <strong className="ad-stat-value">{s.value}</strong>
              <span className="ad-stat-label">{s.label}</span>
            </Link>
          </li>
        ))}
        <li>
          <Link to="/admin/residents" className="db-card ad-stat is-room">
            <span className="ad-stat-icon" aria-hidden="true"><Icon d={ICON.room} /></span>
            <strong className="ad-stat-value">{occupied}<small>/{total}</small></strong>
            <span className="ad-stat-label">ห้องที่มีผู้อยู่</span>
            <span className="ad-meter" role="img" aria-label={`มีผู้อยู่ ${Math.round((occupied / total) * 100)}%`}>
              <span style={{ width: `${(occupied / total) * 100}%` }} />
            </span>
          </Link>
        </li>
      </ul>

      {overdue.length > 0 && (
        <div className="ad-alert" role="status">
          <Icon d={ICON.alert} />
          <p>
            <strong>พัสดุค้างเกิน {OVERDUE_DAYS} วัน {overdue.length} ชิ้น</strong>
            <span> ห้อง {overdue.map((p) => `${p.roomNo} (${daysWaiting(p)} วัน)`).join(', ')} ควรแจ้งเตือนลูกบ้านให้มารับ</span>
          </p>
          <Link to="/admin/parcels" className="ad-alert-link">ดูพัสดุ</Link>
        </div>
      )}

      <div className="ad-grid">
        <section className="db-card ad-panel">
          <div className="ad-panel-head">
            <h2>คำร้องแจ้งซ่อมล่าสุด</h2>
            <Link to="/admin/repairs">ดูทั้งหมด</Link>
          </div>
          <ul className="rp-list ad-list">
            {summary.recentRepairs.map((r) => (
              <li key={r.id}>
                <Link to={`/admin/repairs/${r.id}`} className={`rp-row is-${r.status}`}>
                  <CategoryIcon category={r.category} />
                  <span className="rp-row-body">
                    <span className="rp-row-title">{r.title}</span>
                    <span className="rp-row-meta">ห้อง {r.roomNo} · {CATEGORY_LABEL[r.category]} · {repairNo(r.id)}</span>
                  </span>
                  <span className="rp-row-side">
                    <span className="rp-row-date">{formatDate(r.createdAt)}</span>
                    <span><span className={`rp-status is-${r.status}`}>{STATUS_LABEL[r.status]}</span></span>
                  </span>
                  <span className="rp-row-go"><Icon d={ICON.next} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="ad-col">
          <section className="db-card ad-panel">
            <div className="ad-panel-head">
              <h2>การจองรออนุมัติ</h2>
              <Link to="/admin/bookings">ดูทั้งหมด</Link>
            </div>
            {bookings.length === 0 ? (
              <p className="db-muted">ไม่มีการจองที่รออนุมัติ</p>
            ) : (
              <ul className="rp-list ad-list">
                {bookings.map((b) => (
                  <li key={b.id}>
                    <Link to={`/admin/bookings/${b.id}`} className="rp-row ad-row-compact">
                      <span className="cat-icon bk-icon is-pending" aria-hidden="true"><Icon d={ICON.calendar} /></span>
                      <span className="rp-row-body">
                        <span className="rp-row-title">{findArea(b.areaId)?.name}</span>
                        <span className="rp-row-meta">ห้อง {b.roomNo} · {b.people} คน · {formatDate(b.date)} {slotLabel(b.startHour)} น.</span>
                      </span>
                      <span className="rp-row-go"><span className="sr-only">{BOOKING_STATUS_LABEL[b.status]}</span><Icon d={ICON.next} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="db-card ad-panel">
            <div className="ad-panel-head">
              <h2>ข่าวที่ประกาศล่าสุด</h2>
              <Link to="/admin/news">ดูทั้งหมด</Link>
            </div>
            <ul className="ad-news">
              {news.map((n) => (
                <li key={n.id}>
                  <p className="ad-news-text">{n.urgent && <span className="ad-ntag is-urgent">ด่วน</span>} {n.title}</p>
                  <p className="db-muted">{n.category && NEWS_CATEGORY_LABEL[n.category]} · {formatDate(n.publishAt)}</p>
                  <div className="ad-read">
                    <span className="ad-meter" aria-hidden="true">
                      <span style={{ width: `${(n.readRooms / audienceCount(n.audience)) * 100}%` }} />
                    </span>
                    <span>เปิดอ่านแล้ว {n.readRooms}/{audienceCount(n.audience)} ห้อง</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}

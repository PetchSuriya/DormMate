import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDashboardSummary } from '../api/api.ts'
import { baht, billTotal, isOverdue, listAllBills, type Bill } from '../api/bill.ts'
import { BOOKING_STATUS_LABEL, findArea, listAllBookings, listPendingBookings, slotLabel, type Booking } from '../api/booking.ts'
import { formatDate, localDate, repairNo } from '../api/format.ts'
import { OVERDUE_DAYS, daysWaiting, listAllParcels, type Parcel } from '../api/parcel.ts'
import { getRepairStats, type RepairStats } from '../api/repairStats.ts'
import { occupancy } from '../api/room.ts'
import { NEWS_CATEGORY_LABEL, audienceCount, listNews, type News } from '../api/news.ts'
import { CATEGORY_LABEL, STATUS_LABEL, type DashboardSummary } from '../api/types.ts'
import CategoryIcon from '../components/CategoryIcon.tsx'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import { CategoryChart, WeeklyChart } from '../components/RepairCharts.tsx'
import './Repairs.css'
import './Booking.css'
import './Admin.css'

const today = new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [parcels, setParcels] = useState<Parcel[] | null>(null)
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [upcoming, setUpcoming] = useState(0) // การจองที่อนุมัติแล้วและยังไม่ถึงวันใช้
  const [bills, setBills] = useState<Bill[] | null>(null)
  const [news, setNews] = useState<News[] | null>(null)
  const [repairStats, setRepairStats] = useState<RepairStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getDashboardSummary(), listAllParcels(), listPendingBookings(), listNews(), listAllBookings(), getRepairStats(), listAllBills()])
      .then(([s, p, b, n, all, rs, bl]) => {
        setSummary(s)
        setParcels(p)
        setBookings(b)
        setRepairStats(rs)
        setBills(bl)
        setUpcoming(all.filter((x) => x.status === 'confirmed' && x.date >= localDate(0)).length)
        // ข่าวที่เผยแพร่แล้ว 3 อันล่าสุด
        setNews(n.filter((x) => x.status === 'published').sort((x, y) => y.publishAt.localeCompare(x.publishAt)).slice(0, 3))
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ'))
  }, [])

  if (error) return <p role="alert">{error}</p>
  if (!summary || !parcels || !bookings || !news || !repairStats || !bills) return <p>กำลังโหลด…</p>

  const waiting = parcels.filter((p) => p.status === 'waiting')
  const overdue = waiting.filter((p) => daysWaiting(p) > OVERDUE_DAYS)
  const { occupied, total } = occupancy()

  const unpaid = bills.filter((b) => b.status === 'unpaid')
  const sum = (list: Bill[]) => baht(list.reduce((s, b) => s + billTotal(b), 0))
  const billRows = [
    { id: 'checking', icon: ICON.image, label: 'สลิปรอตรวจ', list: bills.filter((b) => b.status === 'checking') },
    { id: 'overdue', icon: ICON.alert, label: 'เกินกำหนด', list: unpaid.filter(isOverdue) },
    { id: 'unpaid', icon: ICON.clock, label: 'รอชำระ', list: unpaid.filter((b) => !isOverdue(b)) },
  ]

  // part = ส่วนที่เติมในแถบ, rest = ส่วนที่เหลือ
  const stats = [
    { to: '/admin/repairs', icon: ICON.repair, tone: 'repair', label: 'คำร้องรอดำเนินการ', value: summary.repairs.pending, part: ['รอรับเรื่อง', summary.repairs.pending], rest: ['กำลังซ่อม', summary.repairs.inProgress] },
    { to: '/admin/parcels', icon: ICON.parcel, tone: 'parcel', label: 'พัสดุรอรับ', value: waiting.length, part: [`เกิน ${OVERDUE_DAYS} วัน`, overdue.length], rest: ['ยังไม่เกิน', waiting.length - overdue.length] },
    { to: '/admin/bookings', icon: ICON.calendar, tone: 'booking', label: 'การจองรออนุมัติ', value: bookings.length, part: ['รออนุมัติ', bookings.length], rest: ['อนุมัติแล้ว', upcoming] },
    { to: '/admin/residents', icon: ICON.room, tone: 'room', label: 'ห้องที่มีผู้อยู่', value: occupied, of: total, part: ['มีผู้อยู่', occupied], rest: ['ว่าง', total - occupied] },
  ] satisfies { part: [string, number]; rest: [string, number]; [key: string]: unknown }[]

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
        {stats.map(({ to, icon, tone, label, value, of, part, rest }) => (
          <li key={to}>
            <Link to={to} className={`ad-stat is-${tone}`}>
              <span className="ad-stat-icon" aria-hidden="true"><Icon d={icon} /></span>
              <span className="ad-stat-label">{label}</span>
              <strong className="ad-stat-value">{value}{of && <small>/{of}</small>}</strong>
              <span className="ad-meter" aria-hidden="true">
                <span style={{ width: `${(part[1] / (part[1] + rest[1] || 1)) * 100}%` }} />
              </span>
              <span className="ad-stat-split">
                <span>{part[0]} <b>{part[1]}</b></span>
                <span>{rest[0]} <b>{rest[1]}</b></span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <section className="db-card ad-money" aria-labelledby="ad-money-title">
        <div className="ad-money-sum">
          <h2 id="ad-money-title">ยอดค้างจ่ายค่าน้ำค่าไฟ</h2>
          <strong>{sum(unpaid)}</strong>
          <span className="db-muted">จาก {new Set(unpaid.map((b) => b.roomNo)).size} ห้อง (ไม่รวมสลิปรอตรวจ)</span>
        </div>
        <ul>
          {billRows.map((r) => (
            <li key={r.id}>
              <Link to={`/admin/bills?show=${r.id}`} className={`ad-money-row is-${r.id}`}>
                <span className="ad-money-icon" aria-hidden="true"><Icon d={r.icon} /></span>
                <span className="ad-money-body">
                  <span>{r.label}</span>
                  <strong>{r.list.length} บิล</strong>
                  <span className="db-muted">รวม {sum(r.list)}</span>
                </span>
                <Icon d={ICON.next} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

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
        <div className="ad-col">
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
          <WeeklyChart weeks={repairStats.weeks} />
        </div>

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

          <CategoryChart categories={repairStats.categories} />
        </div>
      </div>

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
    </>
  )
}

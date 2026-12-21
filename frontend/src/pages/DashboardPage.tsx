import { useEffect, useState } from 'react'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { getDashboardSummary } from '../api/api.ts'
import { NEWS_CATEGORY_LABEL, listResidentNews, type News } from '../api/news.ts'
import { baht, dueText, isOverdue, owedSummary } from '../api/bill.ts'
import { waitingCount } from '../api/parcel.ts'
import { BOOKING_STATUS_LABEL, findArea, listMyBookings, slotLabel, type Booking } from '../api/booking.ts'
import { formatDate, localDate } from '../api/format.ts'
import { CONTRACT_STATE_LABEL, contractInfo, formatBaht, getMyRoom, type Room } from '../api/room.ts'
import FloorTower from '../components/FloorTower.tsx'
import { STATUS_LABEL, type DashboardSummary } from '../api/types.ts'
import { ROLE_LABEL } from '../components/ResidentLayout.tsx'
import './Room.css'
import './Booking.css'
import './DashboardPage.css'

const shortMonth = (ymd: string) => new Date(ymd + 'T00:00').toLocaleDateString('th-TH', { month: 'short' })

// เวลาที่เหลือก่อนถึงช่วงจอง แบบอ่านเร็ว: อีก 40 นาที / อีก 3 ชั่วโมง / พรุ่งนี้ / อีก 5 วัน
function timeUntil(ymd: string, startHour: number) {
  const start = new Date(ymd + 'T00:00')
  start.setHours(startHour)
  const mins = Math.round((start.getTime() - Date.now()) / 60000)
  if (mins <= 0) return mins > -120 ? 'กำลังใช้งาน' : 'ผ่านไปแล้ว'
  if (ymd === localDate(0)) return mins < 60 ? `อีก ${mins} นาที` : `อีก ${Math.floor(mins / 60)} ชั่วโมง`
  if (ymd === localDate(1)) return 'พรุ่งนี้'
  const days = Math.round((new Date(ymd + 'T00:00').getTime() - new Date(localDate(0) + 'T00:00').getTime()) / 86400000)
  return `อีก ${days} วัน`
}

export default function DashboardPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [room, setRoom] = useState<Room | null>(null)
  const [bookings, setBookings] = useState<Booking[]>([])
  const [news, setNews] = useState<News[]>([])
  const [error, setError] = useState('')
  const { hash } = useLocation() // กดแจ้งเตือนข่าวแล้วมาที่ #news-<id>

  useEffect(() => {
    Promise.all([getDashboardSummary(), getMyRoom(user), listMyBookings(user), listResidentNews(user.roomNo)])
      .then(([sum, r, bk, nw]) => {
        setSummary(sum)
        setRoom(r)
        // ที่จะถึง = ยังไม่ผ่าน และยังมีผล เรียงใกล้สุดก่อน
        setBookings(bk.filter((b) => b.date >= localDate(0) && (b.status === 'pending' || b.status === 'confirmed')).reverse().slice(0, 3))
        setNews(nw)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ'))
  }, [user, hash])

  useEffect(() => {
    if (hash.startsWith('#news-')) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' })
  }, [hash, news])

  if (error) return <p role="alert">{error}</p>
  if (!summary || !room) return <p>กำลังโหลด…</p>

  // 3 ข่าวแรก ถ้าข่าวที่กดมาจากแจ้งเตือนไม่ติด 3 อันนี้ ให้ขึ้นมาแทนอันสุดท้าย
  const opened = news.find((n) => hash === '#news-' + n.id)
  const top = news.slice(0, 3)
  const shownNews = opened && !top.includes(opened) ? [...top.slice(0, 2), opened] : top
  const parcelsWaiting = waitingCount(user)
  const owed = owedSummary(user)
  const late = Boolean(owed.next && isOverdue(owed.next))
  const contract = room.contract ? contractInfo(room.contract) : null
  const recent = summary.recentRepairs.filter((r) => r.status === 'pending' || r.status === 'in_progress').slice(0, 3)

  return (
    <>
      {/* ส่วนหัว: ข้อความซ้าย รูปห้องขวาตัดโค้ง การ์ดกระจกลอยทับขอบรูป */}
      <header className="db-hero">
        <div className="db-hero-copy">
          <p className="db-hero-eyebrow">ห้อง {user.roomNo} · ชั้น {room.floor} · {ROLE_LABEL[user.role]}</p>
          <h1>สวัสดี คุณ{user.name.split(' ')[0]}</h1>
          <p className="db-hero-lead">
            {late ? `มีบิลเกินกำหนด ยอดค้างจ่าย ${baht(owed.total)}` : parcelsWaiting > 0 ? `วันนี้มีพัสดุรอรับ ${parcelsWaiting} ชิ้นที่สำนักงานนิติบุคคล` : owed.next ? `มีบิลรอจ่าย ${baht(owed.total)}` : 'ห้องของคุณเรียบร้อยดี ไม่มีอะไรค้างรอ'}
          </p>
          <div className="db-actions">
            <Link to="/repairs/new" className="db-btn db-btn-primary">+ แจ้งซ่อม</Link>
            <Link to="/bookings" className="db-btn">จองพื้นที่</Link>
          </div>
        </div>
        <div className="db-hero-photo" />

        <ul className="db-glass-row">
          <li>
            {/* มีใบเดียวไปหน้าจ่ายเลย หลายใบไปหน้ารวม */}
            <Link to={owed.count === 1 ? `/bills/${owed.next!.id}` : '/bills'} className={late ? 'db-glass db-tile is-late' : 'db-glass db-tile'}>
              <span>บิลค้างจ่าย{owed.count > 1 && ` ${owed.count} ใบ`}</span>
              <strong>{owed.next ? baht(owed.total) : 'ไม่มี'}</strong>
              <small>{owed.next ? dueText(owed.next) : 'จ่ายครบทุกบิลแล้ว'}</small>
            </Link>
          </li>
          <li>
            <Link to="/parcels" className="db-glass db-tile">
              <span>พัสดุรอรับ</span>
              <strong>{parcelsWaiting > 0 ? `${parcelsWaiting} ชิ้น` : 'ไม่มี'}</strong>
              <small>{parcelsWaiting > 0 ? 'รับได้ที่สำนักงานนิติบุคคล' : 'ไม่มีพัสดุค้างรับ'}</small>
            </Link>
          </li>
          <li>
            <Link to="/repairs" className="db-glass db-tile">
              <span>คำร้องที่ยังไม่เสร็จ</span>
              <strong>{summary.repairs.pending + summary.repairs.inProgress} รายการ</strong>
              <small>{STATUS_LABEL.pending} {summary.repairs.pending} · {STATUS_LABEL.in_progress} {summary.repairs.inProgress}</small>
            </Link>
          </li>
          <li>
            <Link to={bookings[0] ? `/bookings/${bookings[0].id}` : '/bookings'} className="db-glass db-tile">
              <span>การจองถัดไป</span>
              <strong>{bookings[0] ? findArea(bookings[0].areaId)?.name : 'ยังไม่มี'}</strong>
              <small>{bookings[0] ? `${formatDate(bookings[0].date)} · ${slotLabel(bookings[0].startHour)}` : 'จองพื้นที่ส่วนกลางได้ที่นี่'}</small>
            </Link>
          </li>
        </ul>
      </header>

      <div className="db-grid">
        <section className="db-card">
          <div className="db-card-head"><h2>ห้องของฉัน</h2><Link to="/room">ดูข้อมูลห้อง</Link></div>
          <div className="db-room">
            <div>
              <p className="db-room-no">{user.roomNo}</p>
              <dl className="db-facts">
                <div><dt>ชั้น / ขนาด</dt><dd>{room.floor} · {room.size} ตร.ม.</dd></div>
                <div><dt>ค่าเช่า</dt><dd>{formatBaht(room.rent)}</dd></div>
                <div><dt>เจ้าของห้อง</dt><dd>{user.role === 'owner' ? 'คุณ (เจ้าของห้อง)' : (room.owner?.name ?? '–')}</dd></div>
              </dl>
            </div>
            <FloorTower floor={room.floor} />
          </div>
          {contract ? (
            <div className="db-contract">
              <div className="db-contract-head">
                <p>{contract.state === 'expired' ? 'หมดสัญญาแล้ว' : <>สัญญาเหลือ <strong>{contract.daysLeft}</strong> วัน</>}</p>
                <span className={`rm-pill is-${contract.state}`}>{CONTRACT_STATE_LABEL[contract.state]}</span>
              </div>
              <div className={`rm-bar is-${contract.state}`} aria-hidden="true">
                <span style={{ width: `${contract.progress * 100}%` }} />
              </div>
              <p className="db-muted">สิ้นสุด {formatDate(room.contract!.end)}</p>
            </div>
          ) : (
            <p className="db-muted">ยังไม่มีสัญญาเช่า</p>
          )}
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
          {bookings.length === 0 && <p className="db-muted">ยังไม่มีการจองที่จะถึง</p>}
          <ul className="db-tickets">
            {bookings.map((b) => {
              const area = findArea(b.areaId)
              return (
                <li key={b.id}>
                  <Link to={`/bookings/${b.id}`} className={`db-ticket is-${b.status}`}>
                    <span className="db-ticket-stub">
                      <strong>{Number(b.date.slice(8))}</strong>
                      {shortMonth(b.date)}
                    </span>
                    <span className="db-ticket-body">
                      <span className="db-ticket-top">
                        <strong>{area?.name}</strong>
                        <span className={`bk-status is-${b.status}`}>{BOOKING_STATUS_LABEL[b.status]}</span>
                      </span>
                      <span className="db-muted">ชั้น {area?.floor} · {slotLabel(b.startHour)} · {timeUntil(b.date, b.startHour)}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
            {bookings.length < 3 && (
              <li><Link to="/bookings/new" className="db-ticket-add">+ จองพื้นที่ส่วนกลาง</Link></li>
            )}
          </ul>
        </section>

        <section className="db-card">
          <h2>ข่าวจากนิติบุคคล</h2>
          <ul className="db-news">
            {shownNews.length === 0 && <li className="db-muted">ยังไม่มีประกาศ</li>}
            {shownNews.map((n) => (
              <li key={n.id} id={'news-' + n.id} className={`${n.urgent ? 'is-urgent' : `is-${n.category}`}${n === opened ? ' is-opened' : ''}`}>
                <div className="db-news-meta">
                  <span className={`db-tag is-${n.urgent ? 'urgent' : n.category}`}>
                    {n.urgent ? 'ด่วน · ' : ''}{n.category && NEWS_CATEGORY_LABEL[n.category]}
                  </span>
                  <time dateTime={n.publishAt} className="db-muted">{new Date(n.publishAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</time>
                </div>
                <p>{n.title}</p>
                {n === opened && <p className="db-news-text">{n.body}</p>}
              </li>
            ))}
          </ul>
        </section>

      </div>
    </>
  )
}

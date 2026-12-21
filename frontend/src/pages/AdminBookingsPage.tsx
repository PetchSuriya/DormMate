import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import type { AdminContext } from '../components/AdminLayout.tsx'
import {
  AREAS,
  BOOKING_STATUS_LABEL,
  approveBooking,
  findArea,
  findConflict,
  isPast,
  listAllBookings,
  openLabel,
  rejectBooking,
  slotLabel,
  slotStarts,
  type Booking,
  type BookingStatus,
} from '../api/booking.ts'
import { dayLabel, formatDate, formatDateTime, localDate } from '../api/format.ts'
import BookingSchedule from '../components/BookingSchedule.tsx'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Booking.css'
import './Admin.css'

type Filter = Exclude<BookingStatus, 'used'> | 'all'
const FILTERS: Filter[] = ['pending', 'confirmed', 'rejected', 'cancelled', 'all']
const REASONS = ['ช่วงเวลานี้นิติบุคคลใช้จัดกิจกรรม', 'พื้นที่ปิดปรับปรุง', 'จำนวนคนเกินที่พื้นที่รับได้']
const REASON_MAX = 300
const CLOSED_TEXT: Partial<Record<BookingStatus, string>> = {
  confirmed: 'การจองนี้ยืนยันแล้ว เปลี่ยนสถานะจากหน้านี้ไม่ได้',
  used: 'ลูกบ้านใช้พื้นที่ตามการจองนี้แล้ว',
  cancelled: 'ลูกบ้านยกเลิกการจองนี้เอง จึงไม่ต้องดำเนินการต่อ',
}
const AREA_ICON: Record<string, string> = { meeting: ICON.users, fitness: ICON.gym, pool: ICON.pool, hall: ICON.hall }
const sortKey = (b: Booking) => b.date + String(b.startHour).padStart(2, '0')
const when = (b: Booking) => `${formatDate(b.date)} ${slotLabel(b.startHour)} น.`

export default function AdminBookingsPage() {
  const { refreshCounts } = useOutletContext<AdminContext>()
  const { id } = useParams()
  const navigate = useNavigate()
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [error, setError] = useState('')
  const [params] = useSearchParams()
  // มาจากแผงห้องในหน้าลูกบ้าน (?room=412): ดูทุกสถานะของห้องนั้น
  const [filter, setFilter] = useState<Filter>(params.get('room') ? 'all' : 'pending')
  const [area, setArea] = useState('')
  const [search, setSearch] = useState(params.get('room') ?? '')
  const [notice, setNotice] = useState('')
  // วันที่ที่กดเลื่อนในตารางเวลา ใช้เฉพาะตอนที่ยังเปิดการจองเดิมอยู่ เปิดรายการอื่นแล้วตารางไปวันของรายการนั้น
  const [picked, setPicked] = useState<{ id?: string; date: string } | null>(null)
  const panelRef = useRef<HTMLElement>(null)

  // กล่องอนุมัติ / ไม่อนุมัติ
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [acting, setActing] = useState<{ booking: Booking; kind: 'approve' | 'reject' } | null>(null)
  const [reason, setReason] = useState('')
  const [actError, setActError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    listAllBookings()
      .then(setBookings)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดการจองไม่สำเร็จ'))
  }, [])

  // จอแคบ แผงรายละเอียดอยู่ใต้ตาราง: เลือกแถวแล้วเลื่อนลงไปให้เห็น
  useEffect(() => {
    if (id && !window.matchMedia('(min-width: 1200px)').matches) panelRef.current?.scrollIntoView({ block: 'start' })
  }, [id])

  useEffect(() => {
    const d = dialogRef.current
    if (acting && d && !d.open) d.showModal()
  }, [acting])

  const list = bookings ?? []
  const today = localDate(0)
  const scoped = list.filter((b) => (!area || b.areaId === area) && (!search || b.roomNo.startsWith(search)))
  const count = (f: Filter) => scoped.filter((b) => f === 'all' || b.status === f).length
  // รออนุมัติ: ใกล้วันใช้ก่อน — แท็บอื่น: ล่าสุดก่อน
  const shown = scoped
    .filter((b) => filter === 'all' || b.status === filter)
    .sort((a, b) => (filter === 'pending' ? sortKey(a).localeCompare(sortKey(b)) : sortKey(b).localeCompare(sortKey(a))))
  const selected = list.find((b) => b.id === id) ?? null
  const day = picked && picked.id === id ? picked.date : (selected?.date ?? today)
  const groups = [...new Set(shown.map((b) => b.date))].map((date) => ({ date, items: shown.filter((b) => b.date === date) }))
  const selectedClash = selected?.status === 'pending' ? findConflict(selected, list) : undefined

  function open(kind: 'approve' | 'reject', b: Booking, e?: MouseEvent) {
    e?.stopPropagation()
    setActing({ booking: b, kind })
    setReason('')
    setActError('')
  }

  async function handleAct(e: FormEvent) {
    e.preventDefault()
    if (!acting) return
    const { booking: b, kind } = acting
    if (kind === 'reject' && !reason.trim()) return setActError('กรุณาใส่เหตุผล')
    setSaving(true)
    try {
      const updated = kind === 'approve' ? await approveBooking(b.id) : await rejectBooking(b.id, reason)
      setBookings((all) => all?.map((x) => (x.id === updated.id ? updated : x)) ?? null)
      dialogRef.current?.close()
      setNotice(
        kind === 'approve'
          ? `อนุมัติ ${updated.no} แล้ว · ระบบแจ้งเตือนห้อง ${updated.roomNo} แล้ว`
          : `ไม่อนุมัติ ${updated.no} แล้ว · ระบบแจ้งเตือนห้อง ${updated.roomNo} พร้อมเหตุผลแล้ว`,
      )
      refreshCounts()
    } catch (err) {
      setActError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <header className="db-top">
        <div>
          <h1>การจองพื้นที่</h1>
          <p className="db-muted">ตรวจคำขอจองและอนุมัติ ระบบจะแจ้งเตือนลูกบ้านทุกครั้งที่เปลี่ยนสถานะ</p>
        </div>
      </header>

      {notice && (
        <div className="ad-success" role="status">
          <Icon d={ICON.check} />
          <p>{notice}</p>
          <button type="button" className="ad-success-close" aria-label="ปิดข้อความ" onClick={() => setNotice('')}>×</button>
        </div>
      )}

      <div className="ad-areas" role="group" aria-label="กรองตามพื้นที่">
        {AREAS.map((a) => {
          const pending = list.filter((b) => b.areaId === a.id && b.status === 'pending').length
          const taken = new Set(list.filter((b) => b.areaId === a.id && b.date === today && b.status !== 'rejected' && b.status !== 'cancelled').map((b) => b.startHour))
          // แถบเวลาวันนี้: ช่องที่จองแล้วแสดงแม้เลยเวลาไปแล้ว
          const slots = slotStarts(a).map((h) => ({ h, state: taken.has(h) ? 'taken' : isPast(today, h) ? 'past' : 'free' }))
          const free = slots.filter((x) => x.state === 'free').length
          return (
            <button
              key={a.id}
              type="button"
              className={`db-card ad-area is-${a.id}`}
              aria-pressed={area === a.id}
              onClick={() => setArea((cur) => (cur === a.id ? '' : a.id))}
            >
              <span className="ad-area-icon" aria-hidden="true"><Icon d={AREA_ICON[a.id] ?? ICON.calendar} /></span>
              <span className="ad-area-body">
                <span className="ad-area-name">{a.name}</span>
                <span className={pending ? 'ad-area-count' : 'ad-area-count is-zero'}><strong>{pending}</strong> รออนุมัติ</span>
              </span>
              <span className="ad-area-day">
                <span className="ad-area-slots" aria-hidden="true">
                  {slots.map((x) => <span key={x.h} className={`is-${x.state}`} title={`${slotLabel(x.h)} น.`} />)}
                </span>
                <span>วันนี้จอง {taken.size} {free ? `ว่างอีก ${free} ช่วง` : 'ไม่มีช่วงว่างแล้ว'}</span>
              </span>
              <span className="ad-area-info">
                <span>ไม่เกิน {a.capacity} คน</span>
                <span>เปิด {openLabel(a)}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="ad-plist-bar">
        <div className="rp-tabs" role="group" aria-label="กรองตามสถานะ">
          {FILTERS.map((f) => (
            <button key={f} type="button" className="rp-tab" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === 'all' ? 'ทั้งหมด' : BOOKING_STATUS_LABEL[f]} {bookings && count(f)}
            </button>
          ))}
        </div>
        <div className="ad-search">
          <label htmlFor="bk-search" className="sr-only">ค้นหาตามเลขห้อง</label>
          <input id="bk-search" type="search" inputMode="numeric" placeholder="ค้นหาเลขห้อง" value={search} onChange={(e) => setSearch(e.target.value.replace(/\D/g, ''))} />
        </div>
      </div>

      {error ? (
        <p role="alert">{error}</p>
      ) : !bookings ? (
        <p>กำลังโหลด…</p>
      ) : (
        <div className={selected ? 'ad-split has-panel ad-bookings' : 'ad-split ad-bookings'}>
          <div className="db-card ad-table-wrap">
            {shown.length === 0 ? (
              <p className="ad-table-empty">ไม่พบการจอง</p>
            ) : (
              <table className="ad-table ad-bktable">
                <thead>
                  <tr>
                    <th scope="col">เลขที่จอง</th>
                    <th scope="col">ห้อง</th>
                    <th scope="col">พื้นที่ / เวลา</th>
                    <th scope="col">สถานะ / การจัดการ</th>
                  </tr>
                </thead>
                {groups.map(({ date, items }) => (
                  <tbody key={date}>
                    <tr className="ad-day"><th scope="rowgroup" colSpan={4}>{dayLabel(date)}</th></tr>
                    {items.map((b) => {
                      const clash = b.status === 'pending' ? findConflict(b, list) : undefined
                      return (
                        <tr key={b.id} className={b.id === id ? 'is-selected' : clash ? 'is-clash' : undefined} onClick={() => navigate(`/admin/bookings/${b.id}`)}>
                          <td>
                            <Link to={`/admin/bookings/${b.id}`} className="ad-no" aria-current={b.id === id ? 'true' : undefined} onClick={(e) => e.stopPropagation()}>
                              {b.no}
                            </Link>
                          </td>
                          <td className="ad-nowrap">
                            <span className="ad-room">{b.roomNo}</span>
                            <span className="ad-cell-sub">{b.residentName}</span>
                          </td>
                          <td className="ad-nowrap">
                            {findArea(b.areaId)?.name}
                            <span className="ad-cell-sub">{slotLabel(b.startHour)} · {b.people} คน</span>
                          </td>
                          <td>
                            {b.status === 'pending' ? (
                              <span className="ad-actions">
                                <button type="button" className="db-btn db-btn-primary ad-pick-btn" disabled={Boolean(clash)} aria-describedby={clash ? `clash-${b.id}` : undefined} onClick={(e) => open('approve', b, e)}>
                                  อนุมัติ<span className="sr-only"> {b.no}</span>
                                </button>
                                <button type="button" className="ad-reject-btn" onClick={(e) => open('reject', b, e)}>
                                  ไม่อนุมัติ<span className="sr-only"> {b.no}</span>
                                </button>
                              </span>
                            ) : (
                              <span className={`bk-status is-${b.status}`}>{BOOKING_STATUS_LABEL[b.status]}</span>
                            )}
                            {clash && (
                              <span className="ad-clash" id={`clash-${b.id}`}>
                                <Icon d={ICON.alert} />ชนกับ {clash.no} ที่ยืนยันแล้ว
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                ))}
              </table>
            )}
          </div>

          <section ref={panelRef} className="db-card ad-panel ad-detail" aria-label="รายละเอียดการจอง">
            <BookingSchedule
              bookings={list}
              date={day}
              onDate={(date) => setPicked({ id, date })}
              focusArea={selected?.areaId ?? area}
              selectedId={id}
            />
            {!id ? (
              <p className="db-muted">กดช่องในตารางเวลาหรือเลขที่จองเพื่อดูรายละเอียด</p>
            ) : !selected ? (
              <p>ไม่พบการจองนี้</p>
            ) : (
              <>
                <div className="ad-detail-head ad-bk-divide">
                  <div>
                    <p className="db-muted">{selected.no}</p>
                    <h2>{findArea(selected.areaId)?.name}</h2>
                  </div>
                  <Link to="/admin/bookings" className="ad-detail-close" aria-label="ปิดรายละเอียด">×</Link>
                </div>
                <span className={`bk-status rp-status-lg is-${selected.status}`}>{BOOKING_STATUS_LABEL[selected.status]}</span>

                {selectedClash && (
                  <p className="ad-clash is-box">
                    <Icon d={ICON.alert} />ช่วงเวลานี้ชนกับ {selectedClash.no} ที่ยืนยันแล้ว (ห้อง {selectedClash.roomNo})
                  </p>
                )}

                <dl className="ad-facts">
                  <div><dt>ผู้จอง</dt><dd>คุณ{selected.residentName}</dd></div>
                  <div><dt>ห้อง</dt><dd>{selected.roomNo}</dd></div>
                  <div><dt>วันที่</dt><dd>{formatDate(selected.date)}</dd></div>
                  <div><dt>เวลา</dt><dd>{slotLabel(selected.startHour)} น.</dd></div>
                  <div><dt>จำนวนคน</dt><dd>{selected.people} คน</dd></div>
                  <div><dt>ส่งคำขอเมื่อ</dt><dd>{formatDateTime(selected.createdAt)}</dd></div>
                </dl>

                <div className="ad-symptom">
                  <h3>หมายเหตุจากลูกบ้าน</h3>
                  <p className={selected.note ? undefined : 'db-muted'}>{selected.note || 'ไม่มีหมายเหตุ'}</p>
                </div>

                {selected.status === 'pending' ? (
                  <div className="ad-advance ad-decide">
                    <button type="button" className="db-btn ad-advance-btn ad-btn-danger" onClick={() => open('reject', selected)}>ไม่อนุมัติ</button>
                    <button type="button" className="db-btn db-btn-primary ad-advance-btn" disabled={Boolean(selectedClash)} onClick={() => open('approve', selected)}>อนุมัติ</button>
                  </div>
                ) : selected.status === 'rejected' ? (
                  <div className="ad-note-sent is-reject">
                    <h3>เหตุผลที่ไม่อนุมัติ (ลูกบ้านเห็นข้อความนี้)</h3>
                    <p>{selected.rejectReason || 'ไม่ได้ระบุ'}</p>
                  </div>
                ) : (
                  <p className="ad-closed">{CLOSED_TEXT[selected.status]}</p>
                )}
              </>
            )}
          </section>
        </div>
      )}

      <dialog ref={dialogRef} className="ad-dialog" aria-labelledby="bk-dlg-title" onClose={() => setActing(null)}>
        {acting && (
          <form onSubmit={handleAct} noValidate>
            <h2 id="bk-dlg-title">
              {acting.kind === 'approve' ? `อนุมัติการจอง ${acting.booking.no}?` : `ไม่อนุมัติการจอง ${acting.booking.no}`}
            </h2>
            <p className="db-muted">
              {findArea(acting.booking.areaId)?.name} {when(acting.booking)} · ห้อง {acting.booking.roomNo} · {acting.booking.people} คน
            </p>

            {acting.kind === 'approve' ? (
              <p>ระบบจะเปลี่ยนสถานะเป็น "ยืนยันแล้ว" และแจ้งเตือนห้อง {acting.booking.roomNo}</p>
            ) : (
              <div className="rp-field">
                <label htmlFor="bk-reason">เหตุผล (ลูกบ้านจะเห็นข้อความนี้)</label>
                <div className="ad-reasons">
                  {REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className="ad-reason"
                      aria-pressed={reason === r}
                      onClick={() => {
                        setReason(r)
                        setActError('')
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <textarea
                  id="bk-reason"
                  rows={3}
                  maxLength={REASON_MAX}
                  autoFocus
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value)
                    setActError('')
                  }}
                  placeholder="เลือกเหตุผลด้านบน หรือพิมพ์เอง"
                  aria-invalid={Boolean(actError)}
                  aria-describedby={actError ? 'bk-dlg-err' : undefined}
                />
              </div>
            )}

            {actError && <p id="bk-dlg-err" className="rp-error" role="alert">{actError}</p>}

            <div className="ad-dialog-actions">
              <button type="button" className="db-btn" onClick={() => dialogRef.current?.close()}>ยกเลิก</button>
              {acting.kind === 'approve' ? (
                <button type="submit" className="db-btn db-btn-primary" disabled={saving} autoFocus>
                  {saving ? 'กำลังบันทึก…' : 'ยืนยันอนุมัติ'}
                </button>
              ) : (
                <button type="submit" className="db-btn ad-btn-danger-solid" disabled={saving}>
                  {saving ? 'กำลังบันทึก…' : 'ยืนยันไม่อนุมัติ'}
                </button>
              )}
            </div>
          </form>
        )}
      </dialog>
    </>
  )
}

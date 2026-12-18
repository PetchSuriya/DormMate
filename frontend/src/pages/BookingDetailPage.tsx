import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { BOOKING_STATUS_LABEL, cancelBooking, findArea, getBooking, slotLabel, type Booking } from '../api/booking.ts'
import { formatDate, formatDateTime } from '../api/format.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Booking.css'

export default function BookingDetailPage() {
  const { user } = useOutletContext<ResidentContext>()
  const { id = '' } = useParams()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [error, setError] = useState('')
  const [cancelError, setCancelError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    getBooking(user, id)
      .then(setBooking)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดการจองไม่สำเร็จ'))
  }, [user, id])

  async function confirmCancel() {
    setCancelling(true)
    setCancelError('')
    try {
      setBooking(await cancelBooking(user, id))
      dialogRef.current?.close()
    } catch (e) {
      setCancelError(e instanceof Error ? e.message : 'ยกเลิกไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setCancelling(false)
    }
  }

  const back = <Link to="/bookings" className="rp-back"><Icon d={ICON.back} />จองพื้นที่ส่วนกลาง</Link>
  if (error) return <>{back}<p role="alert">{error}</p></>
  if (!booking) return <p>กำลังโหลด…</p>

  const area = findArea(booking.areaId)
  const canCancel = booking.status === 'pending' || booking.status === 'confirmed'

  return (
    <>
      <header className="db-top">
        <div>
          {back}
          <h1>{area?.name}</h1>
          <p className="db-muted">เลขที่ {booking.no} · ส่งคำขอเมื่อ {formatDateTime(booking.createdAt)}</p>
        </div>
        <span className={`bk-status rp-status-lg is-${booking.status}`}>{BOOKING_STATUS_LABEL[booking.status]}</span>
      </header>

      {booking.status === 'rejected' && (
        <div className="bk-rejected" role="status">
          <p><strong>นิติบุคคลไม่อนุมัติการจองนี้</strong></p>
          <p>เหตุผล: {booking.rejectReason || 'ไม่ได้ระบุ'}</p>
          <div><Link to={`/bookings/new?area=${booking.areaId}`} className="db-btn db-btn-primary">จองใหม่</Link></div>
        </div>
      )}

      <section className="db-card bk-detail">
        <dl className="rp-facts">
          <div><dt>พื้นที่</dt><dd>{area?.name} (ชั้น {area?.floor})</dd></div>
          <div><dt>วันที่</dt><dd>{formatDate(booking.date)}</dd></div>
          <div><dt>เวลา</dt><dd>{slotLabel(booking.startHour)}</dd></div>
          <div><dt>จำนวนคน</dt><dd>{booking.people} คน</dd></div>
          <div className="rp-full"><dt>หมายเหตุ</dt><dd className="rp-text">{booking.note || '—'}</dd></div>
        </dl>
        {canCancel && (
          <div>
            <button type="button" className="db-btn rp-btn-danger" onClick={() => dialogRef.current?.showModal()}>
              ยกเลิกการจอง
            </button>
          </div>
        )}
      </section>

      <dialog ref={dialogRef} className="rp-dialog" aria-labelledby="cancel-title" onClose={() => setCancelError('')}>
        <h2 id="cancel-title">ยกเลิกการจองนี้?</h2>
        <p>
          {area?.name} {formatDate(booking.date)} {slotLabel(booking.startHour)} จะถูกยกเลิก และช่วงเวลานี้จะเปิดให้คนอื่นจองได้
        </p>
        {cancelError && <p className="rp-error" role="alert">{cancelError}</p>}
        <div className="rp-actions">
          <button type="button" className="db-btn" onClick={() => dialogRef.current?.close()} autoFocus>
            ไม่ยกเลิก
          </button>
          <button type="button" className="db-btn rp-btn-danger-solid" onClick={confirmCancel} disabled={cancelling}>
            {cancelling ? 'กำลังยกเลิก…' : 'ยืนยันยกเลิก'}
          </button>
        </div>
      </dialog>
    </>
  )
}

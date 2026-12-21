import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listRepairs } from '../api/api.ts'
import { findArea, isPast, listMyBookings, slotLabel } from '../api/booking.ts'
import { formatDate } from '../api/format.ts'
import { listMyParcels } from '../api/parcel.ts'
import type { User } from '../api/types.ts'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'

interface Row {
  to: string
  icon: string
  tone: string
  label: string
  count: number
  detail: string
}

async function loadRows(user: User): Promise<Row[]> {
  const [repairs, parcels, bookings] = await Promise.all([listRepairs({ limit: 100 }), listMyParcels(user), listMyBookings(user)])
  const open = repairs.data.filter((r) => r.status === 'pending' || r.status === 'in_progress')
  const waiting = parcels.filter((p) => p.status === 'waiting')
  const upcoming = bookings.filter((b) => (b.status === 'pending' || b.status === 'confirmed') && !isPast(b.date, b.startHour))
  const next = upcoming.at(-1) // listMyBookings เรียงไกลสุดก่อน ตัวท้ายจึงใกล้สุด
  return [
    { to: '/repairs', icon: ICON.repair, tone: 'repair', label: 'คำร้องที่ยังไม่เสร็จ', count: open.length, detail: open[0] ? `ล่าสุด: ${open[0].title}` : 'ไม่มีเรื่องค้าง' },
    { to: '/parcels', icon: ICON.parcel, tone: 'parcel', label: 'พัสดุรอรับ', count: waiting.length, detail: waiting.length ? 'รับได้ที่สำนักงานนิติบุคคล' : 'ไม่มีพัสดุรอรับ' },
    { to: '/bookings', icon: ICON.calendar, tone: 'booking', label: 'การจองที่กำลังจะถึง', count: upcoming.length, detail: next ? `ถัดไป: ${findArea(next.areaId)?.name} ${formatDate(next.date)} ${slotLabel(next.startHour)} น.` : 'ยังไม่มีการจอง' },
  ]
}

// การ์ด "กิจกรรมของฉัน" ในหน้าโปรไฟล์ (สไตล์อยู่ใน Profile.css)
export default function MyActivity({ user }: { user: User }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    loadRows(user)
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดกิจกรรมไม่สำเร็จ'))
  }, [user])

  return (
    <section className="db-card pf-card" aria-labelledby="pf-activity">
      <h2 id="pf-activity">กิจกรรมของฉัน</h2>
      {error ? (
        <p role="alert">{error}</p>
      ) : !rows ? (
        <p className="db-muted">กำลังโหลด…</p>
      ) : (
        <ul className="pf-acts">
          {rows.map((r) => (
            <li key={r.to}>
              <Link to={r.to} className="pf-act">
                <span className={`pf-act-icon is-${r.tone}`} aria-hidden="true"><Icon d={r.icon} /></span>
                <span className="pf-act-text">
                  <span className="pf-act-label">{r.label}</span>
                  <span className="db-muted">{r.detail}</span>
                </span>
                <strong className={r.count ? 'pf-act-count' : 'pf-act-count is-zero'}>{r.count}</strong>
                <span className="pf-act-go"><Icon d={ICON.next} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

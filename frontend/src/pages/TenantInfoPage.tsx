import { useEffect, useState } from 'react'
import { Link, Navigate, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { formatDate } from '../api/format.ts'
import { contractInfo, formatBaht, getMyRoom, type Room } from '../api/room.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Room.css'

// เจ้าของห้องดูข้อมูลผู้เช่า (ดูอย่างเดียว)
export default function TenantInfoPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [room, setRoom] = useState<Room | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user.role !== 'owner') return
    getMyRoom(user)
      .then(setRoom)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ'))
  }, [user])

  if (user.role !== 'owner') return <Navigate to="/room" replace />
  if (error) return <p role="alert">{error}</p>
  if (!room) return <p>กำลังโหลด…</p>

  const { tenant, contract } = room
  const show = room.status === 'occupied' && tenant

  return (
    <>
      <header className="db-top">
        <div>
          <Link to="/room" className="rp-back"><Icon d={ICON.back} />กลับ</Link>
          <h1>ข้อมูลผู้เช่า</h1>
          <p className="db-muted">ห้อง {room.roomNo}</p>
        </div>
      </header>

      <section className="db-card rm-narrow">
        {show ? (
          <dl className="rm-facts rm-facts-2">
            <div><dt>ชื่อ</dt><dd>{tenant.name}</dd></div>
            <div><dt>เบอร์โทร</dt><dd><a href={`tel:${tenant.phone}`}>{tenant.phone}</a></dd></div>
            <div className="rm-full"><dt>อีเมล</dt><dd><a href={`mailto:${tenant.email}`}>{tenant.email}</a></dd></div>
            {contract && (
              <>
                <div><dt>วันเริ่มสัญญา</dt><dd>{formatDate(contract.start)}</dd></div>
                <div><dt>วันสิ้นสุดสัญญา</dt><dd>{formatDate(contract.end)}</dd></div>
                <div><dt>ค่าเช่า</dt><dd>{formatBaht(room.rent)}</dd></div>
                <div><dt>วันที่เหลือ</dt><dd>{Math.max(0, contractInfo(contract).daysLeft)} วัน</dd></div>
              </>
            )}
          </dl>
        ) : (
          <p className="db-muted">ยังไม่มีผู้เช่า</p>
        )}
        <div><Link to="/room" className="db-btn">กลับ</Link></div>
      </section>
    </>
  )
}

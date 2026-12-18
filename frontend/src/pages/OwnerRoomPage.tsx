import { useEffect, useState } from 'react'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { ROOM_STATUS_LABEL, formatBaht, getMyRoom, type Room } from '../api/room.ts'
import ContractBox from '../components/ContractBox.tsx'
import './Room.css'

export default function OwnerRoomPage() {
  const { user } = useOutletContext<ResidentContext>()
  const saved = (useLocation().state as { saved?: boolean } | null)?.saved
  const [room, setRoom] = useState<Room | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getMyRoom(user)
      .then(setRoom)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลห้องไม่สำเร็จ'))
  }, [user])

  if (error) return <p role="alert">{error}</p>
  if (!room) return <p>กำลังโหลด…</p>

  const hasTenant = room.status === 'occupied' && room.tenant

  return (
    <>
      <header className="db-top">
        <div>
          <h1>ห้องของฉัน</h1>
          <p className="db-muted">ข้อมูลห้องและสัญญาเช่า</p>
        </div>
        <Link to="/room/edit" className="db-btn db-btn-primary">แก้ไขข้อมูลห้อง</Link>
      </header>

      {saved && <p className="rm-saved" role="status">บันทึกข้อมูลห้องแล้ว</p>}

      <div className="rm-grid">
        <section className="db-card rm-wide">
          <div className="rm-title">
            <p className="db-room-no">{room.roomNo}</p>
            <span className={`rm-pill is-${room.status}`}>{ROOM_STATUS_LABEL[room.status]}</span>
          </div>
          <dl className="rm-facts">
            <div><dt>ชั้น</dt><dd>{room.floor}</dd></div>
            <div><dt>ขนาด</dt><dd>{room.size} ตร.ม.</dd></div>
            <div><dt>ค่าเช่า</dt><dd>{formatBaht(room.rent)}</dd></div>
            <div className="rm-full"><dt>รายละเอียดห้อง</dt><dd className="rm-text">{room.description || '—'}</dd></div>
          </dl>
        </section>

        <section className="db-card">
          <h2>ผู้เช่า</h2>
          {hasTenant ? (
            <>
              <dl className="rm-facts rm-facts-2">
                <div><dt>ชื่อ</dt><dd>{room.tenant!.name}</dd></div>
                <div><dt>เบอร์โทร</dt><dd>{room.tenant!.phone}</dd></div>
              </dl>
              <div><Link to="/room/tenant" className="db-btn">ดูข้อมูลผู้เช่า</Link></div>
            </>
          ) : (
            <p className="db-muted">ยังไม่มีผู้เช่า</p>
          )}
        </section>

        <section className="db-card">
          <h2>สัญญาเช่า</h2>
          {hasTenant && room.contract ? <ContractBox contract={room.contract} /> : <p className="db-muted">ไม่มีสัญญาเช่า</p>}
        </section>
      </div>
    </>
  )
}

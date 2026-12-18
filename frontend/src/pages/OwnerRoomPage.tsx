import { useEffect, useState } from 'react'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { ROOM_STATUS_LABEL, getMyRoom, type Room } from '../api/room.ts'
import ContractBox from '../components/ContractBox.tsx'
import RoomSummary from '../components/RoomSummary.tsx'
import RoomRepairs from '../components/RoomRepairs.tsx'
import PersonCard from '../components/PersonCard.tsx'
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
    <div className="rm-page">
      <header className="db-top">
        <div>
          <h1>ห้องของฉัน</h1>
          <p className="db-muted">ข้อมูลห้องและสัญญาเช่า</p>
        </div>
        <Link to="/room/edit" className="db-btn">แก้ไขข้อมูลห้อง</Link>
      </header>

      {saved && <p className="rm-saved" role="status">บันทึกข้อมูลห้องแล้ว</p>}

      <div className="rm-grid">
        <div className="rm-col rm-col-main">
          <RoomSummary room={room} badge={<span className={`rm-pill is-${room.status}`}>{ROOM_STATUS_LABEL[room.status]}</span>} />
          <RoomRepairs className="rm-repairs-card" />
        </div>

        <div className="rm-col rm-col-side">
          <section className="db-card rm-contract-card">
            <h2>สัญญาเช่า</h2>
            {hasTenant && room.contract ? <ContractBox contract={room.contract} /> : <p className="db-muted">ไม่มีสัญญาเช่า</p>}
          </section>

          {hasTenant ? (
            <PersonCard title="ผู้เช่า" name={room.tenant!.name} phone={room.tenant!.phone} role={`ผู้เช่าห้อง ${room.roomNo}`}>
              <Link to="/room/tenant" className="db-btn">ดูข้อมูลผู้เช่า</Link>
            </PersonCard>
          ) : (
            <section className="db-card rm-person">
              <h2>ผู้เช่า</h2>
              <p className="db-muted">ยังไม่มีผู้เช่า</p>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

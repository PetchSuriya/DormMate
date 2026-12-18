import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { contractInfo, formatBaht, getMyRoom, type Room } from '../api/room.ts'
import ContractBox from '../components/ContractBox.tsx'
import './Room.css'

// ผู้เช่าดูข้อมูลห้อง (ดูอย่างเดียว)
export default function TenantRoomPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [room, setRoom] = useState<Room | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getMyRoom(user)
      .then(setRoom)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลห้องไม่สำเร็จ'))
  }, [user])

  if (error) return <p role="alert">{error}</p>
  if (!room) return <p>กำลังโหลด…</p>

  const state = room.contract && contractInfo(room.contract).state

  return (
    <>
      <header className="db-top">
        <div>
          <h1>ข้อมูลห้อง</h1>
          <p className="db-muted">ห้องที่คุณเช่าอยู่</p>
        </div>
      </header>

      {state === 'ending' && (
        <p className="rm-warn" role="status">
          สัญญาเช่าใกล้หมดแล้ว หากต้องการต่อสัญญา โปรดติดต่อเจ้าของห้อง{' '}
          <a href={`tel:${room.owner.phone}`}>{room.owner.phone}</a>
        </p>
      )}
      {state === 'expired' && (
        <p className="rm-warn is-expired" role="status">
          สัญญาเช่าหมดอายุแล้ว โปรดติดต่อเจ้าของห้อง <a href={`tel:${room.owner.phone}`}>{room.owner.phone}</a>
        </p>
      )}

      <div className="rm-grid">
        <section className="db-card rm-wide">
          <p className="db-room-no">{room.roomNo}</p>
          <dl className="rm-facts">
            <div><dt>ชั้น</dt><dd>{room.floor}</dd></div>
            <div><dt>ขนาด</dt><dd>{room.size} ตร.ม.</dd></div>
            <div><dt>ค่าเช่า</dt><dd>{formatBaht(room.rent)}</dd></div>
            <div className="rm-full"><dt>รายละเอียดห้อง</dt><dd className="rm-text">{room.description || '—'}</dd></div>
          </dl>
        </section>

        <section className="db-card">
          <h2>เจ้าของห้อง</h2>
          <dl className="rm-facts rm-facts-2">
            <div><dt>ชื่อ</dt><dd>{room.owner.name}</dd></div>
            <div><dt>เบอร์โทร</dt><dd><a href={`tel:${room.owner.phone}`}>{room.owner.phone}</a></dd></div>
          </dl>
        </section>

        <section className="db-card">
          <h2>สัญญาเช่า</h2>
          {room.contract ? <ContractBox contract={room.contract} /> : <p className="db-muted">ไม่มีสัญญาเช่า</p>}
        </section>
      </div>
    </>
  )
}

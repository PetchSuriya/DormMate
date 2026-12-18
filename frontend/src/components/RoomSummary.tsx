import type { ReactNode } from 'react'
import type { Room } from '../api/room.ts'
import FloorTower from './FloorTower.tsx'

// การ์ดห้อง: เลขห้อง + ค่าเช่า + ชั้น/ขนาด ข้างตึกจิ๋ว แล้วตามด้วยรายละเอียดห้อง
export default function RoomSummary({ room, badge }: { room: Room; badge?: ReactNode }) {
  return (
    <section className="db-card rm-hero">
      <div className="rm-hero-top">
        <div className="rm-hero-main">
          <div className="rm-title">
            <p className="rm-no">{room.roomNo}</p>
            {badge}
          </div>
          <p className="rm-rent"><strong>{room.rent.toLocaleString('th-TH')}</strong> บาท/เดือน</p>
          <ul className="rm-chips">
            <li>ชั้น {room.floor}</li>
            <li>{room.size} ตร.ม.</li>
          </ul>
        </div>
        <FloorTower floor={room.floor} />
      </div>
      <div className="rm-desc">
        <h2>รายละเอียดห้อง</h2>
        <p className="rm-text">{room.description || 'ยังไม่มีรายละเอียดห้อง'}</p>
      </div>
    </section>
  )
}

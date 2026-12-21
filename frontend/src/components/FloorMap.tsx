import { Link } from 'react-router-dom'
import { FLOORS, isEnding, isOccupied, occupantOf, type Room } from '../api/room.ts'
import './FloorMap.css'

const stateOf = (r: Room) => (isEnding(r) ? 'ending' : isOccupied(r) ? 'occupied' : 'vacant')
const LABEL = { occupied: 'มีผู้อยู่', vacant: 'ว่าง', ending: 'สัญญาใกล้หมด' }

interface Props {
  rooms: Room[] // ทุกห้องในตึก
  shown: Room[] // ห้องที่ตรงตัวกรอง ห้องอื่นจางลงแต่ยังอยู่ตำแหน่งเดิม
  floor: number // 0 = ทุกชั้น
  selectedNo?: string
}

// ผังตึก: ชั้นบนสุดอยู่บน แต่ละช่องคือห้อง กดเพื่อเปิดรายละเอียด
export default function FloorMap({ rooms, shown, floor, selectedNo }: Props) {
  const match = new Set(shown.map((r) => r.roomNo))
  const floors = [...FLOORS].reverse().filter((f) => !floor || f === floor)
  return (
    <div className="db-card fm">
      <ul className="fm-legend">
        {(['occupied', 'vacant', 'ending'] as const).map((s) => <li key={s}><span className={`fm-key is-${s}`} />{LABEL[s]}</li>)}
      </ul>
      {floors.map((f) => (
        <section key={f} className="fm-floor" aria-label={`ชั้น ${f}`}>
          <h3>ชั้น {f}</h3>
          <ul className="fm-rooms">
            {rooms.filter((r) => r.floor === f).map((r) => {
              const text = [LABEL[stateOf(r)], occupantOf(r.roomNo)].filter(Boolean).join(' · ')
              return (
                <li key={r.roomNo}>
                  <Link
                    to={`/admin/residents/${r.roomNo}`}
                    className={`fm-room is-${stateOf(r)}${match.has(r.roomNo) ? '' : ' is-dim'}`}
                    aria-current={r.roomNo === selectedNo ? 'true' : undefined}
                    aria-label={`ห้อง ${r.roomNo} ${text}`}
                    title={`ห้อง ${r.roomNo} · ${text}`}
                  >
                    {r.roomNo}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

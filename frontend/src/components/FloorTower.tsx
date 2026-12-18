import './FloorTower.css'

// ตึกจิ๋วเส้นบาง ไฮไลต์ชั้นที่ห้องอยู่ — ใช้ในการ์ด "ห้องของฉัน"
// shortcut: ยังไม่มีจำนวนชั้นของตึกใน api ใช้ค่าคงที่ 8 ชั้นไปก่อน เมื่อ backend มีข้อมูลตึกค่อยส่งค่าจริงมา
export const BUILDING_FLOORS = 8

export default function FloorTower({ floor, floors = BUILDING_FLOORS }: { floor: number; floors?: number }) {
  const W = 64, ROW = 12, TOP = 10
  const H = TOP + floors * ROW
  return (
    <svg className="db-tower" viewBox={`0 0 ${W + 28} ${H + 6}`} role="img" aria-label={`ห้องอยู่ชั้น ${floor} จาก ${floors} ชั้น`}>
      {/* หลังคา */}
      <path d={`M4 ${TOP} L${W / 2 + 4} 2 L${W + 4} ${TOP}`} className="db-tower-line" />
      {Array.from({ length: floors }, (_, i) => {
        const f = floors - i // นับจากบนลงล่าง
        const y = TOP + i * ROW
        const on = f === floor
        return (
          <g key={f}>
            {on && <rect x="4" y={y} width={W} height={ROW} className="db-tower-on" />}
            {[0, 1, 2].map((w) => (
              <rect key={w} x={12 + w * 18} y={y + 3} width="12" height="6" rx="1" className={on ? 'db-tower-win is-on' : 'db-tower-win'} />
            ))}
            {on && <text x={W + 10} y={y + 9} className="db-tower-label">ชั้น {f}</text>}
          </g>
        )
      })}
      <rect x="4" y={TOP} width={W} height={floors * ROW} className="db-tower-line" />
      <path d={`M0 ${H} H${W + 8}`} className="db-tower-line" />
    </svg>
  )
}

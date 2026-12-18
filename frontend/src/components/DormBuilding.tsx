// ภาพตึกหอพัก: ใช้ตกแต่งหน้า login (ไม่มีข้อมูลจริง)
import './DormBuilding.css'

const FLOORS = 5
const COLS = 3
const FLOOR_H = 74
const TOP = 150
// ห้องที่เปิดไฟ [ชั้นจากบน, คอลัมน์]; ห้องสุดท้ายในลิสต์จะค่อยๆ ติดไฟตอนโหลด
const LIT: [number, number][] = [
  [0, 2],
  [1, 0],
  [2, 1],
  [3, 2],
  [4, 0],
  [1, 2],
]
const AC: [number, number][] = [
  [0, 0],
  [1, 1],
  [2, 2],
  [3, 0],
  [4, 1],
]
const PLANT: [number, number][] = [
  [0, 1],
  [2, 0],
  [3, 1],
  [4, 2],
]

const has = (list: [number, number][], f: number, c: number) => list.some(([a, b]) => a === f && b === c)

function Unit({ f, c }: { f: number; c: number }) {
  const x = 92 + c * 76
  const y = TOP + f * FLOOR_H
  const litIndex = LIT.findIndex(([a, b]) => a === f && b === c)
  const lit = litIndex !== -1
  const late = litIndex === LIT.length - 1
  return (
    <g>
      {/* หน้าต่าง + ผ้าม่าน */}
      <rect x={x} y={y} width={56} height={44} rx={3} fill="#f2faf5" />
      <rect
        x={x + 4}
        y={y + 4}
        width={48}
        height={36}
        rx={2}
        className={late ? 'window late' : 'window'}
        fill={lit ? 'var(--lamp)' : 'var(--primary)'}
      />
      <path d={`M${x + 4} ${y + 4}h14c-2 14 0 26 -14 36z`} fill={lit ? '#f4c25b' : '#4b5270'} />
      <path d={`M${x + 52} ${y + 4}h-14c2 14 0 26 14 36z`} fill={lit ? '#f4c25b' : '#4b5270'} />
      {/* ระเบียง */}
      <rect x={x - 6} y={y + 46} width={68} height={5} rx={2} fill="#f2faf5" />
      <g stroke="#f2faf5" strokeWidth={2.5}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <line key={i} x1={x - 2 + i * 10} y1={y + 51} x2={x - 2 + i * 10} y2={y + 64} />
        ))}
      </g>
      <rect x={x - 6} y={y + 62} width={68} height={4} rx={2} fill="#f2faf5" />
      {has(AC, f, c) && (
        <g>
          <rect x={x + 34} y={y + 28} width={24} height={17} rx={2} fill="#e9edf3" />
          <rect x={x + 34} y={y + 41} width={24} height={4} rx={1} fill="#c9d1dd" />
          <circle cx={x + 46} cy={y + 36} r={5.5} fill="none" stroke="#9aa6b8" strokeWidth={2} />
        </g>
      )}
      {has(PLANT, f, c) && (
        <g>
          <path d={`M${x} ${y + 45}h10l-2 -9h-6z`} fill="#4a858b" />
          <circle cx={x + 2} cy={y + 31} r={6} fill="#4a858b" />
          <circle cx={x + 9} cy={y + 33} r={5} fill="#3c7176" />
        </g>
      )}
    </g>
  )
}

export default function DormBuilding() {
  const bottom = TOP + FLOORS * FLOOR_H
  return (
    <svg
      className="dorm-building"
      viewBox="0 0 400 680"
      preserveAspectRatio="xMidYMax meet"
      role="img"
      aria-label="ภาพตึกหอพักสีเขียวมิ้นต์ มีแท็งก์น้ำบนดาดฟ้าและไฟเปิดอยู่บางห้อง"
    >
      <defs>
        <linearGradient id="dm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-deep)" />
          <stop offset="1" stopColor="var(--sky)" />
        </linearGradient>
      </defs>
      <rect x="-400" y="-400" width="1200" height="1400" fill="url(#dm-sky)" />

      {/* ดวงอาทิตย์ + เมฆ */}
      <circle cx="330" cy="70" r="30" fill="#fff3c4" />
      <g fill="#ffffff" opacity="0.85">
        <ellipse cx="80" cy="74" rx="38" ry="11" />
        <ellipse cx="104" cy="64" rx="22" ry="12" />
        <ellipse cx="300" cy="128" rx="30" ry="8" />
      </g>

      {/* ตึกข้างหลัง */}
      <rect x="-240" y="230" width="310" height="400" fill="#b3d6da" />
      <rect x="330" y="260" width="120" height="400" fill="#b3d6da" />
      <g fill="#e2f0f2">
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <rect x="-20" y={252 + i * 52} width="22" height="26" />
            <rect x="22" y={252 + i * 52} width="22" height="26" />
            <rect x="350" y={282 + i * 52} width="22" height="26" />
            <rect x="392" y={282 + i * 52} width="22" height="26" />
          </g>
        ))}
      </g>

      {/* ดาดฟ้า: แท็งก์น้ำ + เสาอากาศ */}
      <g>
        <rect x="104" y="68" width="8" height="52" fill="#7d8ea6" />
        <rect x="148" y="68" width="8" height="52" fill="#7d8ea6" />
        <rect x="96" y="40" width="68" height="40" rx="6" fill="#9fb2c8" />
        <rect x="140" y="40" width="24" height="40" rx="6" fill="#879ab2" />
        <rect x="96" y="54" width="68" height="3" fill="#879ab2" />
        <path d="M282 120V64M270 78h24M274 92h16" stroke="#7d8ea6" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* ตัวตึก */}
      <rect x="70" y="118" width="260" height={bottom - 118 + 120} fill="var(--facade)" />
      <rect x="306" y="118" width="24" height={bottom - 118 + 120} fill="var(--facade-shade)" />
      <rect x="62" y="110" width="276" height="14" rx="3" fill="#b6e5c8" />

      {Array.from({ length: FLOORS }, (_, f) =>
        Array.from({ length: COLS }, (_, c) => <Unit key={`${f}-${c}`} f={f} c={c} />),
      )}

      {/* ชั้นล่าง: ประตู + ป้าย */}
      <rect x="70" y={bottom} width="260" height="10" fill="var(--facade-shade)" />
      <rect x="160" y={bottom + 24} width="80" height="96" rx="4" fill="var(--primary)" />
      <rect x="166" y={bottom + 30} width="32" height="90" fill="#4b5270" />
      <rect x="202" y={bottom + 30} width="32" height="90" fill="#4b5270" />
      <rect x="150" y={bottom + 12} width="100" height="8" rx="2" fill="#f2faf5" />

      {/* ต้นไม้หน้าตึก */}
      <rect x="40" y={bottom + 40} width="8" height="80" fill="#5a4a42" />
      <circle cx="44" cy={bottom + 30} r="30" fill="#4a858b" />
      <circle cx="26" cy={bottom + 46} r="20" fill="#3c7176" />
      <circle cx="64" cy={bottom + 48} r="18" fill="#5c9ba0" />

      {/* ทางเท้า */}
      <rect x="-400" y={bottom + 116} width="1200" height="400" fill="#dde9ea" />
    </svg>
  )
}

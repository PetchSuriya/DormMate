import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listRepairs } from '../api/api.ts'
import { formatDate } from '../api/format.ts'
import { CATEGORY_LABEL, STATUS_LABEL, type Repair } from '../api/types.ts'
import CategoryIcon from './CategoryIcon.tsx'
import '../pages/Repairs.css'

// คำร้องแจ้งซ่อมล่าสุดของห้อง 3 รายการ — ใช้ในหน้าข้อมูลห้อง
export default function RoomRepairs({ className = '' }: { className?: string }) {
  const [repairs, setRepairs] = useState<Repair[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listRepairs({ limit: 3 })
      .then((res) => setRepairs(res.data))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดคำร้องไม่สำเร็จ'))
  }, [])

  return (
    <section className={`db-card ${className}`}>
      <div className="db-card-head">
        <h2>คำร้องแจ้งซ่อมล่าสุด</h2>
        <Link to="/repairs">ดูทั้งหมด</Link>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !repairs ? (
        <p className="db-muted">กำลังโหลด…</p>
      ) : repairs.length === 0 ? (
        <p className="db-muted">
          ห้องนี้ยังไม่มีคำร้องแจ้งซ่อม <Link to="/repairs/new">แจ้งซ่อม</Link>
        </p>
      ) : (
        <ul className="rm-repairs">
          {repairs.map((r) => (
            <li key={r.id}>
              <Link to={`/repairs/${r.id}`} className="rm-repair">
                <CategoryIcon category={r.category} />
                <span className="rm-repair-body">
                  <span className="rm-repair-title">{r.title}</span>
                  <span className="db-muted">{CATEGORY_LABEL[r.category]} · แจ้งเมื่อ {formatDate(r.createdAt)}</span>
                </span>
                <span className={`rp-status is-${r.status}`}>{STATUS_LABEL[r.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

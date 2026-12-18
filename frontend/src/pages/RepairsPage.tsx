import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { listRepairs } from '../api/api.ts'
import { formatDate, repairNo } from '../api/format.ts'
import { CATEGORY_LABEL, STATUSES, STATUS_LABEL, type Repair, type RepairStatus } from '../api/types.ts'
import CategoryIcon from '../components/CategoryIcon.tsx'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'

type Filter = RepairStatus | 'all'

export default function RepairsPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [repairs, setRepairs] = useState<Repair[] | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  useEffect(() => {
    // shortcut: ดึงครั้งเดียว 100 รายการแล้วกรองในเครื่อง พอสำหรับคำร้องของห้องเดียว ถ้าเกินค่อยใช้ ?status= กับแบ่งหน้า
    listRepairs({ limit: 100 })
      .then((res) => setRepairs(res.data))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดคำร้องไม่สำเร็จ'))
  }, [])

  const count = (f: Filter) => (repairs ?? []).filter((r) => f === 'all' || r.status === f).length
  const shown = (repairs ?? []).filter((r) => filter === 'all' || r.status === filter)

  return (
    <>
      <header className="db-top">
        <div>
          <h1>แจ้งซ่อม</h1>
          <p className="db-muted">คำร้องของห้อง {user.roomNo}</p>
        </div>
        <Link to="/repairs/new" className="db-btn db-btn-primary db-fab"><span aria-hidden="true">+</span><span className="db-fab-text">แจ้งซ่อมใหม่</span></Link>
      </header>

      <div className="rp-tabs" role="group" aria-label="กรองตามสถานะ">
        {(['all', ...STATUSES] as Filter[]).map((f) => (
          <button key={f} type="button" className="rp-tab" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'ทั้งหมด' : STATUS_LABEL[f]} {repairs && count(f)}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert">{error}</p>
      ) : !repairs ? (
        <p>กำลังโหลด…</p>
      ) : shown.length === 0 ? (
        <div className="db-card rp-empty">
          <p>{filter === 'all' ? 'ยังไม่มีคำร้องแจ้งซ่อม' : `ไม่มีคำร้องที่${STATUS_LABEL[filter]}`}</p>
          {filter === 'all' && <Link to="/repairs/new">แจ้งซ่อมครั้งแรก</Link>}
        </div>
      ) : (
        <ul className="db-card rp-list">
          {shown.map((r) => (
            <li key={r.id}>
              <Link to={`/repairs/${r.id}`} className={`rp-row is-${r.status}`}>
                <CategoryIcon category={r.category} />
                <span className="rp-row-body">
                  <span className="rp-row-title">{r.title}</span>
                  <span className="rp-row-meta">{CATEGORY_LABEL[r.category]} · {repairNo(r.id)}</span>
                </span>
                <span className="rp-row-side">
                  <span className="rp-row-date">แจ้ง {formatDate(r.createdAt)}</span>
                  <span><span className={`rp-status is-${r.status}`}>{STATUS_LABEL[r.status]}</span></span>
                </span>
                <span className="rp-row-go"><Icon d={ICON.next} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { PARCEL_STATUS_LABEL, listMyParcels, parcelNo, type Parcel, type ParcelStatus } from '../api/parcel.ts'
import { formatDateTime } from '../api/format.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import '../components/CategoryIcon.css'
import './Repairs.css'
import './Parcels.css'

type Filter = ParcelStatus | 'all'
const FILTERS: Filter[] = ['all', 'waiting', 'picked']
// หัวข้อ, คำอธิบาย ของหน้าว่าง แยกตามแท็บ
const EMPTY: Record<Filter, [string, string]> = {
  all: ['ยังไม่มีพัสดุ', 'เมื่อมีพัสดุมาส่งที่ห้องคุณ จะแสดงที่นี่'],
  waiting: ['ไม่มีพัสดุรอรับ', 'พัสดุทุกชิ้นของห้องคุณรับไปแล้ว'],
  picked: ['ยังไม่มีพัสดุที่รับแล้ว', 'พัสดุที่รับจากสำนักงานนิติบุคคลแล้วจะแสดงที่นี่'],
}

export default function ParcelsPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [parcels, setParcels] = useState<Parcel[] | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  useEffect(() => {
    listMyParcels(user)
      .then(setParcels)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดพัสดุไม่สำเร็จ'))
  }, [user])

  const count = (f: Filter) => (parcels ?? []).filter((p) => f === 'all' || p.status === f).length
  const shown = (parcels ?? []).filter((p) => filter === 'all' || p.status === filter)
  const waiting = count('waiting')

  return (
    <>
      <header className="db-top">
        <div>
          <h1>ติดตามพัสดุ</h1>
          <p className="db-muted">พัสดุของห้อง {user.roomNo}</p>
        </div>
        {waiting > 0 && (
          <p className="db-card pc-count"><strong>{waiting}</strong> ชิ้นรอรับ</p>
        )}
      </header>

      {waiting > 0 && (
        <div className="pc-alert" role="status">
          มีพัสดุรอรับ {waiting} ชิ้น รับได้ที่สำนักงานนิติบุคคล ชั้น 1 (08:00–20:00 น.) แสดงรหัสรับพัสดุให้เจ้าหน้าที่ดู
        </div>
      )}

      <div className="rp-tabs" role="group" aria-label="กรองตามสถานะ">
        {FILTERS.map((f) => (
          <button key={f} type="button" className="rp-tab" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'ทั้งหมด' : PARCEL_STATUS_LABEL[f]} {parcels && count(f)}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert">{error}</p>
      ) : !parcels ? (
        <p>กำลังโหลด…</p>
      ) : shown.length === 0 ? (
        <div className="db-card rp-empty">
          <h2>{EMPTY[filter][0]}</h2>
          <p className="db-muted">{EMPTY[filter][1]}</p>
          <Link to="/dashboard" className="db-btn">กลับหน้าหลัก</Link>
        </div>
      ) : (
        <ul className="db-card rp-list pc-list">
          {shown.map((p) => (
            <li key={p.id}>
              <Link to={`/parcels/${p.id}`} className={`rp-row is-${p.status}`}>
                <span className={`cat-icon pc-icon is-${p.status}`} aria-hidden="true"><Icon d={ICON.parcel} /></span>
                <span className="rp-row-body">
                  <span className="rp-row-title">{p.carrier}</span>
                  <span className="rp-row-meta">{p.tracking ? `${p.tracking} · ` : ''}{parcelNo(p)}</span>
                </span>
                <span className="rp-row-side">
                  <span className="rp-row-date">มาถึง {formatDateTime(p.arrivedAt)}</span>
                  <span><span className={`pc-status is-${p.status}`}>{PARCEL_STATUS_LABEL[p.status]}</span></span>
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

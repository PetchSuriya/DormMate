import { useCallback, useEffect, useRef, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import type { AdminContext } from '../components/AdminLayout.tsx'
import { baht, billTotal, currentRound, isOverdue, listAllBills, monthLabel, type Bill } from '../api/bill.ts'
import { formatDate } from '../api/format.ts'
import { occupantOf } from '../api/room.ts'
import BillPanel from '../components/BillPanel.tsx'
import BillStatus from '../components/BillStatus.tsx'
import MeterEntry from '../components/MeterEntry.tsx'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Parcels.css'
import './Admin.css'
import './Bills.css'

const FILTERS = [
  { id: 'checking', label: 'รอตรวจสลิป', icon: ICON.image, test: (b: Bill) => b.status === 'checking' },
  { id: 'overdue', label: 'เกินกำหนด', icon: ICON.alert, test: isOverdue },
  { id: 'unpaid', label: 'รอชำระ', icon: ICON.clock, test: (b: Bill) => b.status === 'unpaid' && !isOverdue(b) },
  { id: 'paid', label: 'ชำระแล้ว', icon: ICON.check, test: (b: Bill) => b.status === 'paid' },
] as const
type FilterId = (typeof FILTERS)[number]['id'] | 'all'
const PAGE = 15

export default function AdminBillsPage() {
  const { refreshCounts } = useOutletContext<AdminContext>()
  const [view, setView] = useState<'bills' | 'meter'>('bills')
  const [bills, setBills] = useState<Bill[] | null>(null)
  const [error, setError] = useState('')
  // มาจากหน้าภาพรวม: ?show=overdue เปิดรายการนั้นให้เลย
  const [params] = useSearchParams()
  const [filter, setFilter] = useState<FilterId>(FILTERS.find((f) => f.id === params.get('show'))?.id ?? 'checking')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [pickedId, setPickedId] = useState('')
  const [notice, setNotice] = useState('')
  const panelRef = useRef<HTMLElement>(null)

  const load = useCallback(() => {
    listAllBills()
      .then(setBills)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดบิลไม่สำเร็จ'))
  }, [])
  useEffect(load, [load])

  const scoped = (bills ?? []).filter((b) => b.roomNo.startsWith(search))
  const active = FILTERS.find((f) => f.id === filter)
  const shown = active ? scoped.filter(active.test) : scoped
  // รอตรวจสลิป: เปิดใบแรกให้เลย ตรวจเสร็จแล้วใบถัดไปขึ้นมาเอง
  const selected = shown.find((b) => b.id === pickedId) ?? (filter === 'checking' ? shown[0] : undefined)

  function changeFilter(f: FilterId) {
    setFilter(f)
    setPickedId('')
    setLimit(PAGE)
  }

  function pick(id: string) {
    setPickedId(id)
    // จอแคบ แผงอยู่ใต้ตาราง: รอวาดแผงก่อนแล้วเลื่อนลงไปให้เห็น
    if (!window.matchMedia('(min-width: 1200px)').matches) requestAnimationFrame(() => panelRef.current?.scrollIntoView({ block: 'start' }))
  }

  function handleDone(message: string) {
    setNotice(message)
    if (filter === 'checking' && selected) setPickedId(shown[shown.indexOf(selected) + 1]?.id ?? '')
    load()
    refreshCounts()
  }

  return (
    <>
      <header className="db-top">
        <div>
          <h1>บิลค่าน้ำค่าไฟ</h1>
          <p className="db-muted">{view === 'meter' ? `กรอกเลขมิเตอร์รอบ${monthLabel(currentRound())}` : 'ตรวจสลิปและติดตามห้องที่ยังไม่จ่าย'}</p>
        </div>
        <div className="ad-seg" role="group" aria-label="เลือกงาน">
          <button type="button" aria-pressed={view === 'bills'} onClick={() => setView('bills')}>บิลที่ส่งแล้ว</button>
          <button type="button" aria-pressed={view === 'meter'} onClick={() => setView('meter')}>กรอกมิเตอร์และส่งบิล</button>
        </div>
      </header>

      {notice && (
        <div className="ad-success" role="status">
          <Icon d={ICON.check} />
          <p>{notice}</p>
          <button type="button" className="ad-success-close" aria-label="ปิดข้อความ" onClick={() => setNotice('')}>×</button>
        </div>
      )}

      {view === 'meter' ? (
        <MeterEntry
          onIssued={(n) => {
            setNotice(`ส่งบิล ${n} ห้องแล้ว ลูกบ้านเห็นบิลในหน้า "บิลของฉัน"`)
            changeFilter('unpaid')
            setView('bills')
            load()
          }}
        />
      ) : error ? (
        <p role="alert">{error}</p>
      ) : !bills ? (
        <p>กำลังโหลด…</p>
      ) : (
        <>
          <div className="ad-areas" role="group" aria-label="กรองตามสถานะ">
            {FILTERS.map((f) => {
              const list = scoped.filter(f.test)
              return (
                <button key={f.id} type="button" className={`db-card ad-area bl-card is-${f.id}`} aria-pressed={filter === f.id} onClick={() => changeFilter(filter === f.id ? 'all' : f.id)}>
                  <span className="ad-area-icon" aria-hidden="true"><Icon d={f.icon} /></span>
                  <span className="ad-area-body">
                    <span className="ad-area-name">{f.label}</span>
                    <span className="ad-area-count"><strong>{list.length}</strong> บิล</span>
                  </span>
                  <span className="ad-area-info">รวม {baht(list.reduce((s, b) => s + billTotal(b), 0))}</span>
                </button>
              )
            })}
          </div>

          <div className="ad-plist-bar">
            <h2>{active?.label ?? 'บิลทั้งหมด'} <span className="db-muted">{shown.length} บิล</span></h2>
            <div className="ad-search bl-search">
              {active && <button type="button" className="db-btn" onClick={() => changeFilter('all')}>ดูทั้งหมด</button>}
              <input type="search" inputMode="numeric" placeholder="ค้นเลขห้อง" aria-label="ค้นเลขห้อง" value={search} onChange={(e) => { setSearch(e.target.value.trim()); setLimit(PAGE) }} />
            </div>
          </div>

          <div className={selected ? 'ad-split ad-bills has-panel' : 'ad-split ad-bills'}>
            <div className="ad-plist">
              <div className="db-card ad-table-wrap">
                {shown.length === 0 ? (
                  <p className="ad-table-empty">{filter === 'checking' && !search ? 'ตรวจสลิปครบแล้ว' : 'ไม่มีบิลในรายการนี้'}</p>
                ) : (
                  <table className="ad-table bl-list">
                    <thead>
                      <tr><th scope="col">ห้อง</th><th scope="col">รอบบิล</th><th scope="col">ยอดเงิน</th><th scope="col">สถานะ</th></tr>
                    </thead>
                    <tbody>
                      {shown.slice(0, limit).map((b) => (
                        <tr key={b.id} className={b.id === selected?.id ? 'is-selected' : undefined} onClick={() => pick(b.id)}>
                          <td>
                            <button type="button" className="bl-open" aria-label={`เปิดบิลห้อง ${b.roomNo} ${monthLabel(b.month)}`}>{b.roomNo}</button>
                            <span className="db-muted">{occupantOf(b.roomNo)}</span>
                          </td>
                          <td>{monthLabel(b.month)}<span className="db-muted">ครบกำหนด {formatDate(b.dueDate)}</span></td>
                          <td className="bl-num"><strong>{baht(billTotal(b))}</strong></td>
                          <td><BillStatus bill={b} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {shown.length > limit && (
                <button type="button" className="db-btn bl-more" onClick={() => setLimit(limit + PAGE)}>แสดงเพิ่ม (เหลือ {shown.length - limit})</button>
              )}
            </div>

            <section ref={panelRef} className="db-card ad-detail" aria-label="รายละเอียดบิล">
              {selected ? <BillPanel key={selected.id} bill={selected} onDone={handleDone} /> : <p className="db-muted">เลือกบิลจากตารางเพื่อดูรายละเอียด</p>}
            </section>
          </div>
        </>
      )}
    </>
  )
}

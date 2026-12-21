import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import type { AdminContext } from '../components/AdminLayout.tsx'
import { listRepairs } from '../api/api.ts'
import { cancelActiveBookings, listAllBookings, renameBookingRoom, type Booking } from '../api/booking.ts'
import { formatDate, localDate } from '../api/format.ts'
import { closeTenantBills, listAllBills, renameBillRoom, type Bill } from '../api/bill.ts'
import { closeTenantParcels, listAllParcels, renameParcelRoom, type Parcel } from '../api/parcel.ts'
import {
  SIGNUP_ROLE_LABEL,
  approveSignup,
  listSignups,
  rejectSignup,
  signupProblem,
  type Signup,
} from '../api/residents.ts'
import {
  BUILDING,
  FLOORS,
  contractInfo,
  formatBaht,
  isEnding,
  isOccupied,
  listRooms,
  moveOutTenant,
  updateContract,
  updateRoomInfo,
  validateContract,
  validateRoomInfo,
  type Contract,
  type Room,
  type RoomInfoField,
} from '../api/room.ts'
import { USE_MOCK } from '../api/mode.ts'
import type { Repair } from '../api/types.ts'
import FloorMap from '../components/FloorMap.tsx'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Admin.css'

type Filter = 'all' | 'occupied' | 'vacant' | 'ending'
const PAGE_SIZE = 15
const REJECT_REASONS = ['เลขห้องไม่ถูกต้อง', 'ไม่พบข้อมูลในทะเบียนผู้พักอาศัย', 'ห้องนี้มีผู้เช่าอยู่แล้ว']
const matches: Record<Filter, (r: Room) => boolean> = {
  all: () => true,
  occupied: isOccupied,
  vacant: (r) => !isOccupied(r),
  ending: isEnding,
}
const phoneLabel = (p: string) => (p.length === 10 ? `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}` : p)
const plusYear = (ymd: string) => {
  const d = new Date(ymd + 'T00:00')
  d.setFullYear(d.getFullYear() + 1)
  d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

type Dialog =
  | { kind: 'approve'; signup: Signup }
  | { kind: 'reject'; signup: Signup }
  | { kind: 'moveOut'; room: Room }

export default function AdminResidentsPage() {
  const { refreshCounts } = useOutletContext<AdminContext>()
  const { roomNo } = useParams()
  const navigate = useNavigate()
  const { key: navKey, state: navState } = useLocation()
  const [rooms, setRooms] = useState<Room[] | null>(null)
  const [signups, setSignups] = useState<Signup[]>([])
  const [repairs, setRepairs] = useState<Repair[]>([])
  const [parcels, setParcels] = useState<Parcel[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [bills, setBills] = useState<Bill[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [filter, setFilter] = useState<Filter>('all')
  const [floor, setFloor] = useState(0)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [view, setView] = useState<'table' | 'map'>('table')

  // แผงรายละเอียด: ดู / แก้ข้อมูลห้อง / แก้สัญญา
  const [mode, setMode] = useState<'view' | 'room' | 'contract'>('view')
  const [roomForm, setRoomForm] = useState({ roomNo: '', floor: '', size: '' })
  const [roomErrors, setRoomErrors] = useState<Partial<Record<RoomInfoField, string>>>({})
  const [contractForm, setContractForm] = useState<Contract>({ start: '', end: '' })
  const [panelError, setPanelError] = useState('')
  const panelRef = useRef<HTMLElement>(null)

  // กล่องยืนยัน
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [reason, setReason] = useState('')
  const [dContract, setDContract] = useState<Contract>({ start: '', end: '' })
  const [dialogError, setDialogError] = useState('')
  const [saving, setSaving] = useState(false)

  async function reload() {
    // shortcut: ดึงทั้งหมดแล้วกรองในเครื่อง (60 ห้อง) — ห้องเกินหลักพันค่อยกรอง/แบ่งหน้าที่ backend
    const [r, s, rp, pc, bk, bl] = await Promise.all([listRooms(), listSignups(), listRepairs({ limit: 100 }), listAllParcels(), listAllBookings(), listAllBills()])
    setRooms(r)
    setSignups(s)
    setRepairs(rp.data)
    setParcels(pc)
    setBookings(bk)
    setBills(bl)
  }

  useEffect(() => {
    reload().catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ'))
  }, [])

  // เปลี่ยนห้องที่เลือก: กลับไปโหมดดู และบนจอแคบเลื่อนลงไปที่แผง
  useEffect(() => {
    setMode('view')
    setPanelError('')
    if (roomNo && !window.matchMedia('(min-width: 1200px)').matches) panelRef.current?.scrollIntoView({ block: 'start' })
  }, [roomNo])

  // กด "ดูห้อง" จากการ์ดคำขอสมัคร: แผงอยู่ต่ำกว่าจอ เลื่อนไปให้เห็น (หลังแผงวาดเนื้อหาแล้ว)
  useEffect(() => {
    if (navState?.toPanel) panelRef.current?.scrollIntoView({ block: 'start' })
  }, [navKey, navState])

  useEffect(() => {
    const d = dialogRef.current
    if (dialog && d && !d.open) d.showModal()
  }, [dialog])

  const all = rooms ?? []
  const q = search.trim()
  const shown = all.filter(
    (r) =>
      matches[filter](r) &&
      (!floor || r.floor === floor) &&
      (!q ||
        r.roomNo.startsWith(q) ||
        [r.owner, r.tenant].some((p) => p && (p.name.includes(q) || p.phone.includes(q.replace(/-/g, ''))))),
  )
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const curPage = Math.min(page, pages)
  const pageRows = shown.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE)
  const selected = all.find((r) => r.roomNo === roomNo) ?? null
  const today = localDate(0)

  // ตัวกรองเปลี่ยน → กลับหน้า 1
  const refilter = (fn: () => void) => {
    fn()
    setPage(1)
  }

  const activity = (no: string) => ({
    repairs: repairs.filter((r) => r.roomNo === no && (r.status === 'pending' || r.status === 'in_progress')).length,
    parcels: parcels.filter((p) => p.roomNo === no && p.status === 'waiting' && !p.formerTenant).length,
    bills: bills.filter((b) => b.roomNo === no && (b.status === 'unpaid' || b.status === 'checking') && !b.formerTenant).length,
    bookings: bookings.filter((b) => b.roomNo === no && (b.status === 'pending' || b.status === 'confirmed') && b.date >= today).length,
    confirmed: bookings.filter((b) => b.roomNo === no && b.status === 'confirmed' && b.date >= today).length,
  })

  // ---- แผง: แก้ข้อมูลห้อง ----
  function startRoomEdit(r: Room) {
    setRoomForm({ roomNo: r.roomNo, floor: String(r.floor), size: String(r.size) })
    setRoomErrors({})
    setPanelError('')
    setMode('room')
  }
  async function saveRoom(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    const errs = validateRoomInfo(selected.roomNo, roomForm)
    setRoomErrors(errs)
    const first = (['roomNo', 'floor', 'size'] as const).find((f) => errs[f])
    if (first) return document.getElementById(`rs-edit-${first}`)?.focus()
    try {
      const r = await updateRoomInfo(selected.roomNo, roomForm)
      if (r.roomNo !== selected.roomNo) {
        // ข้อมูลที่ผูกด้วยเลขห้องย้ายตาม ไม่ให้พัสดุ/การจองค้างอยู่ใต้เลขเดิม
        renameParcelRoom(selected.roomNo, r.roomNo)
        renameBillRoom(selected.roomNo, r.roomNo)
        renameBookingRoom(selected.roomNo, r.roomNo)
      }
      await reload()
      setNotice(`บันทึกข้อมูลห้อง ${r.roomNo} แล้ว${r.roomNo !== selected.roomNo ? ` (เดิมห้อง ${selected.roomNo})` : ''}`)
      setMode('view')
      if (r.roomNo !== selected.roomNo) navigate(`/admin/residents/${r.roomNo}`, { replace: true })
    } catch (err) {
      setPanelError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ')
    }
  }

  // ---- แผง: แก้สัญญา ----
  function startContractEdit(r: Room) {
    setContractForm(r.contract ?? { start: today, end: plusYear(today) })
    setPanelError('')
    setMode('contract')
  }
  async function saveContract(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    const err = validateContract(contractForm)
    if (err) return setPanelError(err)
    try {
      await updateContract(selected.roomNo, contractForm)
      await reload()
      setNotice(`อัปเดตสัญญาห้อง ${selected.roomNo} แล้ว · ระบบแจ้งเตือนเจ้าของห้องและผู้เช่าแล้ว`)
      setMode('view')
    } catch (er) {
      setPanelError(er instanceof Error ? er.message : 'บันทึกไม่สำเร็จ')
    }
  }

  // ---- กล่องยืนยัน ----
  function openDialog(d: Dialog) {
    setDialog(d)
    setReason('')
    setDContract({ start: today, end: plusYear(today) })
    setDialogError('')
  }

  async function handleDialog(e: FormEvent) {
    e.preventDefault()
    if (!dialog) return
    setSaving(true)
    setDialogError('')
    try {
      let text = ''
      if (dialog.kind === 'approve') {
        const s = dialog.signup
        if (s.role === 'tenant') {
          const err = validateContract(dContract)
          if (err) throw new Error(err)
        }
        await approveSignup(s.id, s.role === 'tenant' ? dContract : undefined)
        text = `อนุมัติคุณ${s.name}เป็น${SIGNUP_ROLE_LABEL[s.role]}ห้อง ${s.roomNo} แล้ว · ระบบแจ้งเตือนทางอีเมลแล้ว`
      } else if (dialog.kind === 'reject') {
        if (!reason.trim()) throw new Error('กรุณาใส่เหตุผล')
        const s = await rejectSignup(dialog.signup.id, reason)
        text = `ไม่อนุมัติคุณ${s.name}แล้ว · ระบบแจ้งผู้สมัครพร้อมเหตุผลทางอีเมลแล้ว`
      } else {
        const r = dialog.room
        const name = r.tenant!.name
        await moveOutTenant(r.roomNo)
        closeTenantBills(r.roomNo, name)
        closeTenantParcels(r.roomNo, name)
        const cancelled = await cancelActiveBookings(r.roomNo)
        text = `ย้ายคุณ${name}ออกจากห้อง ${r.roomNo} แล้ว${cancelled ? ` · ยกเลิกการจองที่ค้าง ${cancelled} รายการ` : ''} · ระบบแจ้งเตือนเจ้าของห้องแล้ว`
      }
      await reload()
      dialogRef.current?.close()
      setNotice(text)
      refreshCounts()
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : 'ทำรายการไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSaving(false)
    }
  }

  if (error) return <p role="alert">{error}</p>
  if (!rooms) return <p>กำลังโหลด…</p>

  const cards: { id: Filter; label: string; value: number; icon: string }[] = [
    { id: 'all', label: 'ห้องทั้งหมด', value: all.length, icon: ICON.building },
    { id: 'occupied', label: 'มีผู้อยู่', value: all.filter(isOccupied).length, icon: ICON.users },
    { id: 'vacant', label: 'ห้องว่าง', value: all.filter((r) => !isOccupied(r)).length, icon: ICON.room },
    { id: 'ending', label: 'สัญญาเช่าใกล้หมด (30 วัน)', value: all.filter(isEnding).length, icon: ICON.clock },
  ]
  const act = selected ? activity(selected.roomNo) : null
  const moveOutInfo = dialog?.kind === 'moveOut' ? activity(dialog.room.roomNo) : null

  return (
    <>
      <header className="db-top">
        <div>
          <h1>ลูกบ้าน</h1>
          <p className="db-muted">ข้อมูลห้องและผู้พักอาศัย {BUILDING} · {all.length} ห้อง</p>
        </div>
      </header>

      {notice && (
        <div className="ad-success" role="status">
          <Icon d={ICON.check} />
          <p>{notice}</p>
          <button type="button" className="ad-success-close" aria-label="ปิดข้อความ" onClick={() => setNotice('')}>×</button>
        </div>
      )}

      <div className="ad-rcards" role="group" aria-label="กรองตามสถานะห้อง">
        {cards.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`db-card ad-area is-${c.id}`}
            aria-pressed={filter === c.id}
            onClick={() => refilter(() => setFilter(c.id))}
          >
            <span className="ad-area-icon" aria-hidden="true"><Icon d={c.icon} /></span>
            <span className="ad-area-body">
              <strong className="ad-rcard-value">{c.value}</strong>
              <span className="ad-cell-sub">{c.label}</span>
            </span>
          </button>
        ))}
      </div>

      {signups.length > 0 && (
        <section className="ad-signups" aria-labelledby="su-title">
          <h2 id="su-title">รออนุมัติสมัครสมาชิก ({signups.length})</h2>
          <ul className="ad-signup-list">
            {signups.map((s) => {
              const problem = signupProblem(s)
              const roomFound = all.some((r) => r.roomNo === s.roomNo)
              return (
                <li key={s.id} className="db-card ad-signup">
                  <div className="ad-signup-who">
                    <p className="ad-signup-name">
                      คุณ{s.name} <span className={`ad-role is-${s.role}`}>ขอเป็น{SIGNUP_ROLE_LABEL[s.role]}</span>
                    </p>
                    <p className="ad-cell-sub">{s.email} · {phoneLabel(s.phone)}</p>
                    <p className="ad-cell-sub">ห้อง <strong className="ad-room">{s.roomNo}</strong> · สมัครเมื่อ {formatDate(s.createdAt)}</p>
                    {problem ? (
                      <p className="ad-clash"><Icon d={ICON.alert} />{problem}</p>
                    ) : (
                      <p className="ad-signup-ok"><Icon d={ICON.check} />ผ่านการเช็กห้อง</p>
                    )}
                  </div>
                  <div className="ad-actions">
                    {!problem ? (
                      <button type="button" className="db-btn db-btn-primary ad-pick-btn" onClick={() => openDialog({ kind: 'approve', signup: s })}>
                        อนุมัติ<span className="sr-only"> คุณ{s.name}</span>
                      </button>
                    ) : (
                      // อนุมัติไม่ได้เพราะห้องไม่ว่าง: พาไปที่ห้องนั้นเพื่อจัดการก่อน
                      roomFound && (
                        <Link to={`/admin/residents/${s.roomNo}`} className="db-btn ad-pick-btn" state={{ toPanel: true }}>
                          ดูห้อง {s.roomNo}
                        </Link>
                      )
                    )}
                    <button type="button" className="ad-reject-btn" onClick={() => openDialog({ kind: 'reject', signup: s })}>
                      ไม่อนุมัติ<span className="sr-only"> คุณ{s.name}</span>
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="ad-plist-bar">
        <div className="ad-nfilters">
          <div className="ad-seg" role="group" aria-label="รูปแบบการแสดง">
            <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}><Icon d={ICON.list} />ตาราง</button>
            <button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')}><Icon d={ICON.grid} />ผังห้อง</button>
          </div>
          <label htmlFor="rs-floor" className="sr-only">ชั้น</label>
          <select id="rs-floor" className="ad-select" value={floor} onChange={(e) => refilter(() => setFloor(Number(e.target.value)))}>
            <option value={0}>ทุกชั้น</option>
            {FLOORS.map((f) => <option key={f} value={f}>ชั้น {f}</option>)}
          </select>
          <div className="ad-search">
            <label htmlFor="rs-search" className="sr-only">ค้นหาเลขห้อง ชื่อ หรือเบอร์โทร</label>
            <input id="rs-search" type="search" className="ad-search-wide" placeholder="เลขห้อง ชื่อ หรือเบอร์โทร" value={search} onChange={(e) => refilter(() => setSearch(e.target.value))} />
          </div>
        </div>
        <p className="db-muted ad-count-line" aria-live="polite">{shown.length} ห้อง</p>
      </div>

      <div className={selected ? 'ad-split has-panel ad-residents' : 'ad-split ad-residents'}>
        <div className="ad-rtable">
          {view === 'map' ? (
            <FloorMap rooms={all} shown={shown} floor={floor} selectedNo={roomNo} />
          ) : (
            <div className="db-card ad-table-wrap">
              {shown.length === 0 ? (
                <p className="ad-table-empty">ไม่พบห้องที่ค้นหา</p>
              ) : (
                <table className="ad-table ad-btable ad-restable">
                  <thead>
                    <tr>
                      <th scope="col">ห้อง</th>
                      <th scope="col">ชั้น</th>
                      <th scope="col">เจ้าของห้อง</th>
                      <th scope="col">ผู้เช่า</th>
                      <th scope="col">สถานะห้อง</th>
                      <th scope="col">สัญญาสิ้นสุด</th>
                      <th scope="col"><span className="sr-only">การจัดการ</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((r) => {
                      const info = r.tenant && r.contract ? contractInfo(r.contract) : null
                      return (
                        <tr key={r.roomNo} className={r.roomNo === roomNo ? 'is-selected' : undefined} onClick={() => navigate(`/admin/residents/${r.roomNo}`)}>
                          <td>
                            <Link to={`/admin/residents/${r.roomNo}`} className="ad-no" aria-current={r.roomNo === roomNo ? 'true' : undefined} onClick={(e) => e.stopPropagation()}>
                              {r.roomNo}
                            </Link>
                          </td>
                          <td>{r.floor}</td>
                          <td className="ad-nowrap">
                            {r.owner ? r.owner.name : '–'}
                            {r.owner?.livesHere && <span className="ad-cell-sub">อยู่เอง</span>}
                          </td>
                          <td className="ad-nowrap">{r.tenant ? r.tenant.name : '–'}</td>
                          <td>
                            {isOccupied(r) ? <span className="ad-rstatus is-occupied">มีผู้อยู่</span> : <span className="ad-rstatus is-vacant">ว่าง</span>}
                          </td>
                          <td className={info && info.state !== 'active' ? 'ad-overdue ad-nowrap' : 'ad-nowrap'}>
                            {info ? formatDate(r.contract!.end) : '–'}
                            {info && info.state === 'ending' && <span className="ad-cell-sub">เหลือ {info.daysLeft} วัน</span>}
                            {info && info.state === 'expired' && <span className="ad-cell-sub">หมดแล้ว</span>}
                          </td>
                          <td>
                            <Link to={`/admin/residents/${r.roomNo}`} className="db-btn ad-pick-btn" onClick={(e) => e.stopPropagation()} tabIndex={-1} aria-hidden="true">
                              ดู
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
          {view === 'table' && pages > 1 && (
            <nav className="ad-pager" aria-label="แบ่งหน้า">
              <button type="button" className="db-btn ad-pick-btn" disabled={curPage === 1} onClick={() => setPage(curPage - 1)}>ก่อนหน้า</button>
              <span aria-live="polite">หน้า {curPage} จาก {pages}</span>
              <button type="button" className="db-btn ad-pick-btn" disabled={curPage === pages} onClick={() => setPage(curPage + 1)}>ถัดไป</button>
            </nav>
          )}
        </div>

        <section ref={panelRef} className="db-card ad-panel ad-detail" aria-label="รายละเอียดห้อง">
          {!roomNo ? (
            <p className="db-muted">กดเลขห้องเพื่อดูผู้อยู่ สัญญา และกิจกรรมของห้อง</p>
          ) : !selected ? (
            <p>ไม่พบห้อง {roomNo}</p>
          ) : (
            <>
              <div className="ad-detail-head">
                <div>
                  <p className="db-muted">ชั้น {selected.floor}</p>
                  <h2>ห้อง {selected.roomNo}</h2>
                </div>
                <Link to="/admin/residents" className="ad-detail-close" aria-label="ปิดรายละเอียด">×</Link>
              </div>

              {/* 1. ข้อมูลห้อง */}
              {mode === 'room' ? (
                <form className="ad-rform" onSubmit={saveRoom} noValidate>
                  <h3>แก้ไขข้อมูลห้อง</h3>
                  {(
                    [
                      ['roomNo', 'เลขห้อง', 'numeric', 3],
                      ['floor', 'ชั้น', 'numeric', 1],
                      ['size', 'ขนาด (ตร.ม.)', 'decimal', 5],
                    ] as const
                  ).map(([f, label, im, max]) => (
                    <div key={f} className="rp-field">
                      <label htmlFor={`rs-edit-${f}`}>{label} <span aria-hidden="true">*</span></label>
                      <input
                        id={`rs-edit-${f}`}
                        inputMode={im}
                        maxLength={max}
                        // ต่อ backend จริง: เปลี่ยนเลขห้องแล้วบัญชีลูกบ้านไม่ย้ายตาม จึงล็อกไว้
                        readOnly={f === 'roomNo' && !USE_MOCK}
                        value={roomForm[f]}
                        onChange={(e) => {
                          const val = e.target.value.trim()
                          setRoomForm((v) => ({ ...v, [f]: val }))
                          setRoomErrors((x) => ({ ...x, [f]: undefined }))
                        }}
                        aria-invalid={Boolean(roomErrors[f])}
                        aria-describedby={roomErrors[f] ? `rs-edit-${f}-err` : undefined}
                      />
                      {roomErrors[f] && <p id={`rs-edit-${f}-err`} className="rp-error">{roomErrors[f]}</p>}
                    </div>
                  ))}
                  <p className="db-muted ad-hint">{!USE_MOCK && 'เลขห้องยังแก้ไม่ได้ เพราะผูกกับบัญชีลูกบ้าน · '}ค่าเช่าและรายละเอียดห้องให้เจ้าของห้องแก้เองในหน้าข้อมูลห้อง</p>
                  {panelError && <p className="rp-error" role="alert">{panelError}</p>}
                  <div className="ad-dialog-actions">
                    <button type="button" className="db-btn" onClick={() => setMode('view')}>ยกเลิก</button>
                    <button type="submit" className="db-btn db-btn-primary">บันทึก</button>
                  </div>
                </form>
              ) : (
                <div className="ad-rsec">
                  <div className="ad-rsec-head">
                    <h3>ข้อมูลห้อง</h3>
                    <button type="button" className="db-btn ad-pick-btn" onClick={() => startRoomEdit(selected)}>แก้ไขข้อมูลห้อง</button>
                  </div>
                  <dl className="ad-facts">
                    <div><dt>ขนาด</dt><dd>{selected.size} ตร.ม.</dd></div>
                    <div><dt>ค่าเช่า</dt><dd>{formatBaht(selected.rent)}</dd></div>
                    <div><dt>สถานะห้อง</dt><dd>{isOccupied(selected) ? 'มีผู้อยู่' : 'ว่าง'}</dd></div>
                    <div><dt>ผู้อยู่</dt><dd>{selected.tenant ? 'ผู้เช่า' : selected.owner?.livesHere ? 'เจ้าของอยู่เอง' : '–'}</dd></div>
                  </dl>
                </div>
              )}

              {/* 2. เจ้าของห้อง */}
              <div className="ad-rsec">
                <h3>เจ้าของห้อง <span className="ad-role is-owner">เจ้าของห้อง</span></h3>
                {selected.owner ? (
                  <dl className="ad-plist-dl">
                    <div><dt>ชื่อ</dt><dd>คุณ{selected.owner.name}{selected.owner.livesHere && ' (อยู่เอง)'}</dd></div>
                    <div><dt>เบอร์โทร</dt><dd><a href={`tel:${selected.owner.phone}`}>{phoneLabel(selected.owner.phone)}</a></dd></div>
                    <div><dt>อีเมล</dt><dd>{selected.owner.email}</dd></div>
                    <div><dt>สมาชิกตั้งแต่</dt><dd>{formatDate(selected.owner.since)}</dd></div>
                  </dl>
                ) : (
                  <p className="db-muted">ยังไม่มีเจ้าของในระบบ</p>
                )}
              </div>

              {/* 3. ผู้เช่า */}
              <div className="ad-rsec">
                <h3>ผู้เช่า <span className="ad-role is-tenant">ผู้เช่า</span></h3>
                {!selected.tenant ? (
                  <p className="db-muted">ไม่มีผู้เช่า</p>
                ) : mode === 'contract' ? (
                  <form className="ad-rform" onSubmit={saveContract} noValidate>
                    <ContractFields value={contractForm} onChange={(c) => { setContractForm(c); setPanelError('') }} idPrefix="rs-c" invalid={Boolean(panelError)} />
                    {panelError && <p className="rp-error" role="alert">{panelError}</p>}
                    <div className="ad-dialog-actions">
                      <button type="button" className="db-btn" onClick={() => setMode('view')}>ยกเลิก</button>
                      <button type="submit" className="db-btn db-btn-primary">บันทึกสัญญา</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <dl className="ad-plist-dl">
                      <div><dt>ชื่อ</dt><dd>คุณ{selected.tenant.name}</dd></div>
                      <div><dt>เบอร์โทร</dt><dd><a href={`tel:${selected.tenant.phone}`}>{phoneLabel(selected.tenant.phone)}</a></dd></div>
                      <div><dt>อีเมล</dt><dd>{selected.tenant.email}</dd></div>
                      {selected.contract && (() => {
                        const info = contractInfo(selected.contract)
                        return (
                          <div>
                            <dt>สัญญา</dt>
                            <dd>
                              {formatDate(selected.contract.start)} – {formatDate(selected.contract.end)}
                              <span className={info.state === 'active' ? 'ad-cell-sub' : 'ad-cell-sub ad-text-danger'}>
                                {info.state === 'expired' ? 'หมดสัญญาแล้ว' : `เหลือ ${info.daysLeft} วัน`}
                              </span>
                            </dd>
                          </div>
                        )
                      })()}
                    </dl>
                    <div className="ad-actions">
                      <button type="button" className="db-btn ad-pick-btn" onClick={() => startContractEdit(selected)}>แก้ไขสัญญา</button>
                      <button type="button" className="db-btn ad-pick-btn ad-btn-danger" onClick={() => openDialog({ kind: 'moveOut', room: selected })}>ย้ายออก</button>
                    </div>
                  </>
                )}
              </div>

              {/* 4. กิจกรรมของห้อง */}
              {act && (
                <div className="ad-rsec">
                  <h3>กิจกรรมของห้อง</h3>
                  <ul className="ad-ract">
                    <li><Link to={`/admin/repairs?room=${selected.roomNo}`}><strong>{act.repairs}</strong> คำร้องที่ยังไม่เสร็จ</Link></li>
                    <li><Link to={`/admin/parcels?room=${selected.roomNo}`}><strong>{act.parcels}</strong> พัสดุรอรับ</Link></li>
                    <li><Link to={`/admin/bookings?room=${selected.roomNo}`}><strong>{act.bookings}</strong> การจองที่กำลังจะถึง</Link></li>
                  </ul>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <dialog ref={dialogRef} className="ad-dialog" aria-labelledby="rs-dlg-title" onClose={() => setDialog(null)}>
        {dialog && (
          <form onSubmit={handleDialog} noValidate>
            {dialog.kind === 'approve' && (
              <>
                <h2 id="rs-dlg-title">อนุมัติคุณ{dialog.signup.name}?</h2>
                <p className="db-muted">
                  เป็น{SIGNUP_ROLE_LABEL[dialog.signup.role]}ห้อง {dialog.signup.roomNo} · {dialog.signup.email}
                </p>
                {dialog.signup.role === 'tenant' ? (
                  <ContractFields value={dContract} onChange={(c) => { setDContract(c); setDialogError('') }} idPrefix="rs-dc" invalid={Boolean(dialogError)} />
                ) : (
                  <p>ระบบจะเปิดใช้บัญชีและผูกกับห้อง {dialog.signup.roomNo} ในฐานะเจ้าของห้อง</p>
                )}
              </>
            )}
            {dialog.kind === 'reject' && (
              <>
                <h2 id="rs-dlg-title">ไม่อนุมัติคุณ{dialog.signup.name}</h2>
                <div className="rp-field">
                  <label htmlFor="rs-reason">เหตุผล (ผู้สมัครจะเห็นข้อความนี้)</label>
                  <div className="ad-reasons">
                    {REJECT_REASONS.map((r) => (
                      <button key={r} type="button" className="ad-reason" aria-pressed={reason === r} onClick={() => { setReason(r); setDialogError('') }}>
                        {r}
                      </button>
                    ))}
                  </div>
                  <textarea
                    id="rs-reason"
                    rows={3}
                    maxLength={300}
                    value={reason}
                    onChange={(e) => { setReason(e.target.value); setDialogError('') }}
                    placeholder="เลือกเหตุผลด้านบน หรือพิมพ์เอง"
                    aria-invalid={Boolean(dialogError)}
                    aria-describedby={dialogError ? 'rs-dlg-err' : undefined}
                  />
                </div>
              </>
            )}
            {dialog.kind === 'moveOut' && moveOutInfo && (
              <>
                <h2 id="rs-dlg-title">ย้ายคุณ{dialog.room.tenant?.name}ออกจากห้อง {dialog.room.roomNo}?</h2>
                <p>
                  {USE_MOCK && 'บัญชีนี้จะเข้าใช้งานไม่ได้ '}{dialog.room.owner?.livesHere ? 'ห้องยังมีเจ้าของอยู่เอง' : `${USE_MOCK ? 'และ' : ''}ห้องจะกลับเป็นว่าง`}
                  {!USE_MOCK && ' · บัญชีผู้เช่ายังเข้าสู่ระบบได้ ต้องปิดบัญชีแยกต่างหาก'}
                </p>
                {(moveOutInfo.bills > 0 || moveOutInfo.parcels > 0 || moveOutInfo.bookings > 0) && (
                  <p className="ad-clash is-box">
                    <Icon d={ICON.alert} />
                    <span>
                      ยังมี{[
                        moveOutInfo.bills > 0 && `บิลที่ยังไม่เสร็จ ${moveOutInfo.bills} ใบ`,
                        moveOutInfo.parcels > 0 && `พัสดุรอรับ ${moveOutInfo.parcels} ชิ้น`,
                        moveOutInfo.confirmed > 0 && `การจองที่ยืนยันแล้ว ${moveOutInfo.confirmed} รายการ`,
                        moveOutInfo.bookings - moveOutInfo.confirmed > 0 && `การจองที่รออนุมัติ ${moveOutInfo.bookings - moveOutInfo.confirmed} รายการ`,
                      ].filter(Boolean).join(', ')}
                      {(moveOutInfo.bills > 0 || moveOutInfo.parcels > 0) && ' · ควรเคลียร์ก่อนย้าย เพราะผู้เช่าจะเปิดดูบิลและรหัสรับพัสดุไม่ได้อีก'}
                      {moveOutInfo.bookings > 0 && ' · ระบบจะยกเลิกการจองที่ค้างให้อัตโนมัติ'}
                    </span>
                  </p>
                )}
              </>
            )}

            {dialogError && <p id="rs-dlg-err" className="rp-error" role="alert">{dialogError}</p>}

            <div className="ad-dialog-actions">
              <button type="button" className="db-btn" onClick={() => dialogRef.current?.close()}>ยกเลิก</button>
              <button type="submit" className={dialog.kind === 'approve' ? 'db-btn db-btn-primary' : 'db-btn ad-btn-danger-solid'} disabled={saving}>
                {saving ? 'กำลังบันทึก…' : dialog.kind === 'approve' ? 'ยืนยันอนุมัติ' : dialog.kind === 'reject' ? 'ยืนยันไม่อนุมัติ' : 'ย้ายออก'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  )
}

function ContractFields({ value, onChange, idPrefix, invalid }: { value: Contract; onChange: (c: Contract) => void; idPrefix: string; invalid: boolean }) {
  return (
    <div className="ad-dates">
      <div className="rp-field">
        <label htmlFor={`${idPrefix}-start`}>วันเริ่มสัญญา</label>
        <input id={`${idPrefix}-start`} type="date" value={value.start} onChange={(e) => onChange({ ...value, start: e.target.value })} aria-invalid={invalid} />
      </div>
      <div className="rp-field">
        <label htmlFor={`${idPrefix}-end`}>วันสิ้นสุดสัญญา</label>
        <input id={`${idPrefix}-end`} type="date" min={value.start || undefined} value={value.end} onChange={(e) => onChange({ ...value, end: e.target.value })} aria-invalid={invalid} />
      </div>
    </div>
  )
}

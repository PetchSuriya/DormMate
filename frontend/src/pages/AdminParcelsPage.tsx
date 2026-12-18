import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import {
  CARRIERS,
  OVERDUE_DAYS,
  PARCEL_STATUS_LABEL,
  PARCEL_TYPES,
  PARCEL_TYPE_LABEL,
  confirmPickup,
  createParcel,
  daysWaiting,
  listAllParcels,
  parcelNo,
  type Parcel,
  type ParcelStatus,
  type ParcelType,
} from '../api/parcel.ts'
import { findResident } from '../api/residents.ts'
import { formatDateTime } from '../api/format.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Parcels.css'
import './Admin.css'

type Filter = ParcelStatus | 'all'
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'waiting', label: 'รอรับ' },
  { id: 'picked', label: 'รับแล้ว' },
  { id: 'all', label: 'ทั้งหมด' },
]
const ROOM_MIN = 3 // เลขห้องในระบบยาว 3 หลัก — พิมพ์ครบแล้วเช็กทันที
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })

export default function AdminParcelsPage() {
  const { pathname } = useLocation()
  const [parcels, setParcels] = useState<Parcel[] | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('waiting')
  const [params] = useSearchParams()
  // มาจากแผงห้องในหน้าลูกบ้าน: ?room=412
  const [search, setSearch] = useState(params.get('room') ?? '')
  const [notice, setNotice] = useState('')
  const [newId, setNewId] = useState('')

  // ฟอร์มบันทึกพัสดุ
  const [room, setRoom] = useState('')
  const [carrier, setCarrier] = useState('')
  const [type, setType] = useState<ParcelType>('small')
  const [tracking, setTracking] = useState('')
  const [formErrors, setFormErrors] = useState<{ room?: string; carrier?: string }>({})
  const [saving, setSaving] = useState(false)
  const roomRef = useRef<HTMLInputElement>(null)

  // กล่องยืนยันการรับ
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [picking, setPicking] = useState<Parcel | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    listAllParcels()
      .then(setParcels)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดพัสดุไม่สำเร็จ'))
  }, [])

  // มาจากปุ่ม "บันทึกพัสดุใหม่" ในหน้าภาพรวม: พร้อมพิมพ์เลขห้องเลย
  useEffect(() => {
    if (pathname.endsWith('/new')) roomRef.current?.focus()
  }, [pathname])

  const resident = room.length >= ROOM_MIN ? findResident(room) : undefined
  const roomChecked = room.length >= ROOM_MIN

  const byRoom = (parcels ?? []).filter((p) => !search || p.roomNo.startsWith(search.trim()))
  const count = (f: Filter) => byRoom.filter((p) => f === 'all' || p.status === f).length
  const shown = byRoom.filter((p) => filter === 'all' || p.status === filter)

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    const found: typeof formErrors = {}
    if (!room) found.room = 'กรุณากรอกเลขห้อง'
    else if (!findResident(room)) found.room = 'ไม่พบห้องนี้ในระบบ'
    if (!carrier) found.carrier = 'กรุณาเลือกขนส่ง'
    setFormErrors(found)
    if (found.room) return roomRef.current?.focus()
    if (found.carrier) return document.getElementById('pc-carrier')?.focus()

    setSaving(true)
    try {
      const p = await createParcel({ roomNo: room, carrier, type, tracking })
      setParcels((list) => [p, ...(list ?? [])])
      setNewId(p.id)
      if (filter === 'picked') setFilter('waiting')
      setSearch('')
      setNotice(`บันทึกพัสดุ ${parcelNo(p)} ห้อง ${p.roomNo} แล้ว · ระบบสร้างรหัสรับและแจ้งเตือนห้อง ${p.roomNo} แล้ว`)
      // ขนส่งมักมาส่งทีละหลายชิ้น: เก็บขนส่งกับประเภทไว้ ล้างแค่ห้องกับเลขติดตาม
      setRoom('')
      setTracking('')
      roomRef.current?.focus()
    } catch (err) {
      setFormErrors({ room: err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ กรุณาลองใหม่' })
    } finally {
      setSaving(false)
    }
  }

  function openPickup(p: Parcel) {
    setPicking(p)
    setCode('')
    setCodeError('')
  }

  // เปิดกล่องหลังเนื้อหาในกล่องเรนเดอร์แล้ว ช่องรหัสจึงได้โฟกัส
  useEffect(() => {
    const d = dialogRef.current
    if (picking && d && !d.open) d.showModal()
  }, [picking])

  async function handleConfirm(e: FormEvent) {
    e.preventDefault()
    if (!picking) return
    if (!/^\d{4}$/.test(code)) return setCodeError('กรุณากรอกรหัส 4 หลัก')
    setConfirming(true)
    try {
      const p = await confirmPickup(picking.id, code)
      setParcels((list) => list?.map((x) => (x.id === p.id ? p : x)) ?? null)
      dialogRef.current?.close()
      setNotice(`${parcelNo(p)} ห้อง ${p.roomNo} รับพัสดุแล้ว เวลา ${timeOf(p.pickedAt!)} น.`)
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : 'ยืนยันไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setConfirming(false)
    }
  }

  return (
    <>
      <header className="db-top">
        <div>
          <h1>พัสดุ</h1>
          <p className="db-muted">บันทึกพัสดุที่มาถึง และยืนยันเมื่อลูกบ้านมารับ</p>
        </div>
      </header>

      {notice && (
        <div className="ad-success" role="status">
          <Icon d={ICON.check} />
          <p>{notice}</p>
          <button type="button" className="ad-success-close" aria-label="ปิดข้อความ" onClick={() => setNotice('')}>×</button>
        </div>
      )}

      <div className="ad-parcels">
        <form className="db-card ad-panel ad-pform" onSubmit={handleCreate} noValidate>
          <h2>บันทึกพัสดุใหม่</h2>

          <div className="rp-field">
            <label htmlFor="pc-room">เลขห้อง</label>
            <input
              ref={roomRef}
              id="pc-room"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={room}
              onChange={(e) => {
                setRoom(e.target.value.replace(/\D/g, ''))
                setFormErrors((f) => ({ ...f, room: undefined }))
              }}
              placeholder="เช่น 412"
              aria-invalid={Boolean(formErrors.room) || (roomChecked && !resident)}
              aria-describedby="pc-room-check"
            />
            <p id="pc-room-check" className="ad-room-check" aria-live="polite">
              {formErrors.room ? (
                <span className="is-bad">{formErrors.room}</span>
              ) : !roomChecked ? null : resident ? (
                <span className="is-ok"><Icon d={ICON.user} />ผู้รับ: คุณ{resident.name}</span>
              ) : (
                <span className="is-bad">ไม่พบห้องนี้ในระบบ</span>
              )}
            </p>
          </div>

          <div className="rp-field">
            <label htmlFor="pc-carrier">ขนส่ง</label>
            <select
              id="pc-carrier"
              value={carrier}
              onChange={(e) => {
                setCarrier(e.target.value)
                setFormErrors((f) => ({ ...f, carrier: undefined }))
              }}
              aria-invalid={Boolean(formErrors.carrier)}
              aria-describedby={formErrors.carrier ? 'pc-carrier-err' : undefined}
            >
              <option value="">เลือกขนส่ง</option>
              {CARRIERS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {formErrors.carrier && <p id="pc-carrier-err" className="rp-error">{formErrors.carrier}</p>}
          </div>

          <fieldset className="rp-field">
            <legend>ประเภท</legend>
            <div className="ad-types">
              {PARCEL_TYPES.map((t) => (
                <label key={t} className="ad-type">
                  <input type="radio" name="pc-type" value={t} checked={type === t} onChange={() => setType(t)} />
                  {PARCEL_TYPE_LABEL[t]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="rp-field">
            <label htmlFor="pc-tracking">เลขติดตาม <span className="db-muted">(ไม่บังคับ)</span></label>
            <input id="pc-tracking" autoComplete="off" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="เช่น KEX1029384756" />
          </div>

          <button type="submit" className="db-btn db-btn-primary ad-advance-btn" disabled={saving}>
            {saving ? 'กำลังบันทึก…' : 'บันทึกและแจ้งเตือนลูกบ้าน'}
          </button>
        </form>

        <section className="ad-plist" aria-label="รายการพัสดุ">
          <div className="ad-plist-bar">
            <div className="rp-tabs" role="group" aria-label="กรองตามสถานะ">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" className="rp-tab" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                  {f.label} {parcels && count(f.id)}
                </button>
              ))}
            </div>
            <div className="ad-search">
              <label htmlFor="pc-search" className="sr-only">ค้นหาตามเลขห้อง</label>
              <input id="pc-search" type="search" inputMode="numeric" placeholder="ค้นหาเลขห้อง" value={search} onChange={(e) => setSearch(e.target.value.replace(/\D/g, ''))} />
            </div>
          </div>

          {error ? (
            <p role="alert">{error}</p>
          ) : !parcels ? (
            <p>กำลังโหลด…</p>
          ) : (
            <div className="db-card ad-table-wrap">
              {shown.length === 0 ? (
                <p className="ad-table-empty">{search ? `ไม่พบพัสดุของห้อง ${search}` : filter === 'waiting' ? 'ไม่มีพัสดุรอรับ' : 'ยังไม่มีพัสดุ'}</p>
              ) : (
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th scope="col">เลขที่</th>
                      <th scope="col">ห้อง</th>
                      <th scope="col">ขนส่ง</th>
                      <th scope="col">มาถึง</th>
                      <th scope="col">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((p) => {
                      const days = daysWaiting(p)
                      const overdue = p.status === 'waiting' && days > OVERDUE_DAYS
                      return (
                        <tr key={p.id} className={p.id === newId ? 'is-new' : undefined}>
                          <td className="ad-no">{parcelNo(p)}</td>
                          <td>
                            <span className="ad-room">{p.roomNo}</span>
                            <span className="ad-cell-sub">{findResident(p.roomNo)?.name}</span>
                          </td>
                          <td>
                            {p.carrier}
                            <span className="ad-cell-sub">{PARCEL_TYPE_LABEL[p.type]}{p.tracking && ` · ${p.tracking}`}</span>
                          </td>
                          <td className={overdue ? 'ad-overdue' : 'db-muted'}>
                            {formatDateTime(p.arrivedAt)}
                            {overdue && <span className="ad-cell-sub">ค้าง {days} วัน</span>}
                          </td>
                          <td>
                            {p.status === 'waiting' ? (
                              <button type="button" className="db-btn ad-pick-btn" onClick={() => openPickup(p)}>
                                ยืนยันการรับ<span className="sr-only"> {parcelNo(p)} ห้อง {p.roomNo}</span>
                              </button>
                            ) : (
                              <>
                                <span className={`pc-status is-${p.status}`}>{PARCEL_STATUS_LABEL[p.status]}</span>
                                {p.pickedAt && <span className="ad-cell-sub">{formatDateTime(p.pickedAt)}</span>}
                              </>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>
      </div>

      <dialog ref={dialogRef} className="ad-dialog" aria-labelledby="pk-title" onClose={() => setPicking(null)}>
        {picking && (
          <form onSubmit={handleConfirm} noValidate>
            <h2 id="pk-title">ยืนยันการรับพัสดุ</h2>
            <p className="db-muted">
              {parcelNo(picking)} · ห้อง {picking.roomNo} · คุณ{findResident(picking.roomNo)?.name} · {picking.carrier}
            </p>
            <div className="rp-field">
              <label htmlFor="pk-code">รหัสรับ 4 หลักของลูกบ้าน</label>
              <input
                id="pk-code"
                className="ad-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                autoFocus
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, ''))
                  setCodeError('')
                }}
                aria-invalid={Boolean(codeError)}
                aria-describedby={codeError ? 'pk-err' : undefined}
              />
              {codeError && <p id="pk-err" className="rp-error" role="alert">{codeError}</p>}
            </div>
            {/* TODO: กล่องทดลองสำหรับ demo — เอาออกเมื่อต่อ backend จริง */}
            <p className="ad-demo">
              ทดลอง: {parcelNo(picking)} ของห้อง {picking.roomNo} ใช้รหัส <strong>{picking.pickupCode}</strong> ตรงกับรหัสที่ลูกบ้านเห็นในหน้ารายละเอียดพัสดุ
            </p>
            <div className="ad-dialog-actions">
              <button type="button" className="db-btn" onClick={() => dialogRef.current?.close()}>ยกเลิก</button>
              <button type="submit" className="db-btn db-btn-primary" disabled={confirming}>
                {confirming ? 'กำลังยืนยัน…' : 'ยืนยันรับพัสดุ'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  )
}

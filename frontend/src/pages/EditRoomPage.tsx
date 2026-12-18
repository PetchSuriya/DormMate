import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { ROOM_STATUS_LABEL, getMyRoom, updateMyRoom, type Room, type RoomStatus } from '../api/room.ts'
import ContractBox from '../components/ContractBox.tsx'
import { Icon } from '../components/Icon.tsx'
import RoomSummary from '../components/RoomSummary.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Room.css'

type Field = 'rent' | 'start' | 'end'
const STATUSES: RoomStatus[] = ['occupied', 'vacant']

function validate(status: RoomStatus, rent: string, start: string, end: string) {
  const errors: Partial<Record<Field, string>> = {}
  const n = Number(rent.replace(/,/g, ''))
  if (!rent.trim() || !Number.isFinite(n) || n <= 0) errors.rent = 'ค่าเช่าต้องเป็นตัวเลขที่มากกว่า 0'
  if (status === 'occupied') {
    if (!start) errors.start = 'กรุณาเลือกวันเริ่มสัญญา'
    if (!end) errors.end = 'กรุณาเลือกวันสิ้นสุดสัญญา'
    else if (start && end <= start) errors.end = 'วันสิ้นสุดต้องอยู่หลังวันเริ่ม'
  }
  return errors
}

export default function EditRoomPage() {
  const { user } = useOutletContext<ResidentContext>()
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const [room, setRoom] = useState<Room | null>(null)
  const [loadError, setLoadError] = useState('')
  const [status, setStatus] = useState<RoomStatus>('occupied')
  const [rent, setRent] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const clear = (...fs: Field[]) => setErrors((e) => { const n = { ...e }; fs.forEach((f) => delete n[f]); return n })

  useEffect(() => {
    if (user.role !== 'owner') return
    getMyRoom(user)
      .then((r) => {
        setRoom(r)
        setStatus(r.status)
        setRent(String(r.rent))
        setStart(r.contract?.start ?? '')
        setEnd(r.contract?.end ?? '')
        setDescription(r.description)
      })
      .catch((e: unknown) => setLoadError(e instanceof Error ? e.message : 'โหลดข้อมูลห้องไม่สำเร็จ'))
  }, [user])

  if (user.role !== 'owner') return <Navigate to="/room" replace />
  if (loadError) return <p role="alert">{loadError}</p>
  if (!room) return <p>กำลังโหลด…</p>

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found = validate(status, rent, start, end)
    setErrors(found)
    setSaveError('')
    const first = (['rent', 'start', 'end'] as Field[]).find((f) => found[f])
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`#${first}`)?.focus()
      return
    }
    setSaving(true)
    try {
      await updateMyRoom(user, {
        status,
        rent: Number(rent.replace(/,/g, '')),
        contract: status === 'occupied' ? { start, end } : null,
        description: description.trim(),
      })
      navigate('/room', { state: { saved: true } })
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ กรุณาลองใหม่')
      setSaving(false)
    }
  }

  const fieldProps = (f: Field) => ({
    id: f,
    'aria-invalid': Boolean(errors[f]),
    'aria-describedby': errors[f] ? `err-${f}` : undefined,
  })
  const err = (f: Field) => errors[f] && <p id={`err-${f}`} className="rp-error">{errors[f]}</p>

  // ตัวอย่างหน้าห้องจากค่าที่กรอกอยู่ ค่าเช่าที่ยังไม่ถูกต้องใช้ค่าเดิมไปก่อน
  const rentNum = Number(rent.replace(/,/g, ''))
  const preview: Room = { ...room, status, description: description.trim(), rent: rentNum > 0 ? rentNum : room.rent }
  const previewContract = status === 'occupied' && start && end && end > start ? { start, end } : null

  return (
    <>
      <header className="db-top">
        <div>
          <Link to="/room" className="rp-back"><Icon d={ICON.back} />ห้องของฉัน</Link>
          <h1>แก้ไขข้อมูลห้อง</h1>
        </div>
      </header>

      <div className="rm-edit">
        <form ref={formRef} className="db-card rp-form" onSubmit={handleSubmit} noValidate>
          <div>
            <dl className="rp-who rm-locked">
              <div><dt>ห้อง</dt><dd>{room.roomNo}</dd></div>
              <div><dt>ชั้น</dt><dd>{room.floor}</dd></div>
              <div><dt>ขนาด</dt><dd>{room.size} ตร.ม.</dd></div>
              <span className="rm-lock" aria-hidden="true"><Icon d={ICON.lock} /></span>
            </dl>
            <p className="db-muted rm-hint">เลขห้อง ชั้น และขนาด แก้ได้เฉพาะนิติบุคคล</p>
          </div>

          <div className="rm-dates">
            <fieldset className="rp-field">
              <legend>สถานะห้อง</legend>
              <div className="rp-chips">
                {STATUSES.map((s) => (
                  <label key={s} className="rp-chip">
                    <input type="radio" name="status" value={s} checked={status === s} onChange={() => setStatus(s)} />
                    {ROOM_STATUS_LABEL[s]}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="rp-field">
              <label htmlFor="rent">ค่าเช่า (บาท/เดือน)</label>
              <div className="rm-money">
                <span aria-hidden="true">฿</span>
                <input {...fieldProps('rent')} inputMode="decimal" value={rent} onChange={(e) => { setRent(e.target.value); clear('rent') }} />
              </div>
              {err('rent')}
            </div>
          </div>

          {status === 'occupied' && (
            <div className="rm-dates">
              <div className="rp-field">
                <label htmlFor="start">วันเริ่มสัญญา</label>
                <input {...fieldProps('start')} type="date" value={start} onChange={(e) => { setStart(e.target.value); clear('start', 'end') }} />
                {err('start')}
              </div>
              <div className="rp-field">
                <label htmlFor="end">วันสิ้นสุดสัญญา</label>
                <input {...fieldProps('end')} type="date" value={end} onChange={(e) => { setEnd(e.target.value); clear('end') }} />
                {err('end')}
              </div>
            </div>
          )}

          <div className="rp-field">
            <label htmlFor="description">รายละเอียดห้อง</label>
            <textarea id="description" rows={4} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          {saveError && <p className="rp-error" role="alert">{saveError}</p>}

          <div className="rp-actions">
            <button type="submit" className="db-btn db-btn-primary" disabled={saving}>{saving ? 'กำลังบันทึก…' : 'บันทึก'}</button>
            <Link to="/room" className="db-btn">ยกเลิก</Link>
          </div>
        </form>

        <aside className="rm-preview" aria-label="ตัวอย่างหน้าห้อง">
          <p className="rm-preview-label">ตัวอย่างหน้าห้องหลังบันทึก</p>
          <RoomSummary room={preview} badge={<span className={`rm-pill is-${status}`}>{ROOM_STATUS_LABEL[status]}</span>} />
          <section className="db-card">
            <h2>สัญญาเช่า</h2>
            {previewContract ? <ContractBox contract={previewContract} /> : <p className="db-muted">{status === 'vacant' ? 'ห้องว่าง ไม่มีสัญญาเช่า' : 'เลือกวันเริ่มและวันสิ้นสุดสัญญาเพื่อดูตัวอย่าง'}</p>}
          </section>
        </aside>
      </div>
    </>
  )
}

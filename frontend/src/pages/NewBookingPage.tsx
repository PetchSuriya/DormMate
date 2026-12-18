import { useRef, useState, type FormEvent } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import {
  AREAS,
  BOOKING_STATUS_LABEL,
  MAX_DAYS_AHEAD,
  SLOT_HOURS,
  createBooking,
  findArea,
  isPast,
  slotLabel,
  slotStarts,
  takenHours,
  type Booking,
} from '../api/booking.ts'
import { formatDate, localDate } from '../api/format.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Booking.css'

type Field = 'area' | 'date' | 'slot' | 'people'

export default function NewBookingPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [params] = useSearchParams()
  const formRef = useRef<HTMLFormElement>(null)
  const [areaId, setAreaId] = useState(() => (findArea(params.get('area') ?? '') ? params.get('area')! : ''))
  const [date, setDate] = useState(localDate(0))
  const [startHour, setStartHour] = useState<number | null>(null)
  const [people, setPeople] = useState('1')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [created, setCreated] = useState<Booking | null>(null)

  const clear = (...fs: Field[]) => setErrors((e) => { const n = { ...e }; fs.forEach((f) => delete n[f]); return n })

  const area = findArea(areaId)
  const taken = area && date ? takenHours(area.id, date) : new Set<number>()
  const unavailable = (h: number) => taken.has(h) || isPast(date, h)

  // เปลี่ยนพื้นที่/วันแล้ว ช่วงที่เลือกไว้อาจไม่ว่าง → ล้างทิ้ง
  function pickArea(id: string) {
    setAreaId(id)
    setStartHour(null)
    clear('area', 'slot', 'people')
  }
  function pickDate(d: string) {
    setDate(d)
    setStartHour(null)
    clear('date')
  }

  function validate() {
    const found: Partial<Record<Field, string>> = {}
    const n = Number(people)
    if (!area) found.area = 'กรุณาเลือกพื้นที่'
    if (!date) found.date = 'กรุณาเลือกวันที่'
    else if (date < localDate(0) || date > localDate(MAX_DAYS_AHEAD)) found.date = `จองได้ตั้งแต่วันนี้ถึงอีก ${MAX_DAYS_AHEAD} วัน`
    if (area && startHour === null) found.slot = 'กรุณาเลือกช่วงเวลา'
    if (!Number.isInteger(n) || n < 1) found.people = 'กรุณาใส่จำนวนคนอย่างน้อย 1 คน'
    else if (area && n > area.capacity) found.people = `${area.name}รับได้ไม่เกิน ${area.capacity} คน`
    return found
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found = validate()
    setErrors(found)
    setServerError('')
    const first = (['area', 'date', 'slot', 'people'] as Field[]).find((f) => found[f])
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus()
      return
    }
    setSubmitting(true)
    try {
      setCreated(await createBooking(user, { areaId, date, startHour: startHour!, people: Number(people), note: note.trim() }))
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'จองไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSubmitting(false)
    }
  }

  if (created) {
    return (
      <section className="db-card rp-done" aria-live="polite">
        <span className="rp-done-mark"><Icon d={ICON.check} /></span>
        <h1>ส่งคำขอจองแล้ว</h1>
        <p>
          เลขที่ {created.no} · <span className="bk-status is-pending">{BOOKING_STATUS_LABEL.pending}</span>
        </p>
        <p className="db-muted">
          {findArea(created.areaId)?.name} · {formatDate(created.date)} · {slotLabel(created.startHour)} — นิติบุคคลจะยืนยันภายใน 24 ชั่วโมง
        </p>
        <div className="rp-actions">
          <Link to={`/bookings/${created.id}`} className="db-btn db-btn-primary">ดูการจอง</Link>
          <Link to="/bookings" className="db-btn">กลับไปหน้าจอง</Link>
        </div>
      </section>
    )
  }

  const err = (f: Field) => errors[f] && <p id={`err-${f}`} className="rp-error">{errors[f]}</p>

  return (
    <>
      <header className="db-top">
        <div>
          <Link to="/bookings" className="rp-back"><Icon d={ICON.back} />จองพื้นที่ส่วนกลาง</Link>
          <h1>จองพื้นที่</h1>
        </div>
      </header>

      <div className="bk-layout">
        <form ref={formRef} className="db-card rp-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="rp-field" aria-describedby={errors.area ? 'err-area' : undefined}>
            <legend>1. พื้นที่</legend>
            <div className="rp-chips">
              {AREAS.map((a, i) => (
                <label key={a.id} className="rp-chip">
                  <input
                    type="radio"
                    name="area"
                    checked={areaId === a.id}
                    onChange={() => pickArea(a.id)}
                    data-field={i === 0 ? 'area' : undefined}
                  />
                  {a.name}
                </label>
              ))}
            </div>
            {err('area')}
          </fieldset>

          <div className="rp-field">
            <label htmlFor="date">2. วันที่</label>
            <input
              id="date"
              data-field="date"
              type="date"
              value={date}
              min={localDate(0)}
              max={localDate(MAX_DAYS_AHEAD)}
              onChange={(e) => pickDate(e.target.value)}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? 'err-date' : undefined}
            />
            {err('date')}
          </div>

          <fieldset className="rp-field" aria-describedby={errors.slot ? 'err-slot' : undefined}>
            <legend>3. ช่วงเวลา (ช่วงละ {SLOT_HOURS} ชั่วโมง)</legend>
            {!area ? (
              <p className="db-muted">เลือกพื้นที่ก่อน แล้วช่วงที่ว่างจะขึ้นตรงนี้</p>
            ) : (
              <div className="bk-slots">
                {slotStarts(area).map((h, i) => {
                  const off = unavailable(h)
                  return (
                    <label key={h} className={off ? 'bk-slot is-off' : 'bk-slot'}>
                      <input
                        type="radio"
                        name="slot"
                        checked={startHour === h}
                        disabled={off}
                        onChange={() => { setStartHour(h); clear('slot') }}
                        data-field={i === slotStarts(area).findIndex((x) => !unavailable(x)) ? 'slot' : undefined}
                      />
                      {slotLabel(h)}
                      {off && <span className="sr-only">{taken.has(h) ? ' (มีคนจองแล้ว)' : ' (เลยเวลาแล้ว)'}</span>}
                    </label>
                  )
                })}
              </div>
            )}
            {err('slot')}
          </fieldset>

          <div className="rp-field">
            <label htmlFor="people">4. จำนวนคน{area && <span className="db-muted"> (สูงสุด {area.capacity} คน)</span>}</label>
            <input
              id="people"
              data-field="people"
              type="number"
              inputMode="numeric"
              min={1}
              max={area?.capacity}
              value={people}
              onChange={(e) => { setPeople(e.target.value); clear('people') }}
              aria-invalid={Boolean(errors.people)}
              aria-describedby={errors.people ? 'err-people' : undefined}
            />
            {err('people')}
          </div>

          <div className="rp-field">
            <label htmlFor="note">5. หมายเหตุ <span className="db-muted">(ไม่บังคับ)</span></label>
            <textarea id="note" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          {serverError && <p className="rp-error" role="alert">{serverError}</p>}

          <div className="rp-actions">
            <button type="submit" className="db-btn db-btn-primary" disabled={submitting}>
              {submitting ? 'กำลังส่ง…' : 'ยืนยันการจอง'}
            </button>
            <Link to="/bookings" className="db-btn">ยกเลิก</Link>
          </div>
        </form>

        <aside className="bk-side">
          <section className="db-card" aria-live="polite">
            <h2>สรุปการจอง</h2>
            <dl className="bk-summary">
              <div><dt>พื้นที่</dt><dd>{area ? `${area.name} (ชั้น ${area.floor})` : '—'}</dd></div>
              <div><dt>วันที่</dt><dd>{date ? formatDate(date) : '—'}</dd></div>
              <div><dt>เวลา</dt><dd>{startHour !== null ? slotLabel(startHour) : '—'}</dd></div>
              <div><dt>จำนวนคน</dt><dd>{people || '—'}</dd></div>
              {note.trim() && <div><dt>หมายเหตุ</dt><dd>{note.trim()}</dd></div>}
            </dl>
          </section>
          <section className="db-card">
            <h2>กติกาการจอง</h2>
            <ul className="bk-rules">
              <li>จองได้ล่วงหน้าไม่เกิน {MAX_DAYS_AHEAD} วัน ครั้งละ {SLOT_HOURS} ชั่วโมง</li>
              <li>นิติบุคคลจะยืนยันภายใน 24 ชั่วโมง</li>
              <li>ยกเลิกได้เองระหว่างรอยืนยันหรือหลังยืนยันแล้ว</li>
              <li>จำนวนคนต้องไม่เกินที่พื้นที่รับได้</li>
            </ul>
          </section>
        </aside>
      </div>
    </>
  )
}

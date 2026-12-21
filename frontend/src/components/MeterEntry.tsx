import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react'
import { baht, billTotal, currentRound, getRates, issueBills, listMeterRows, monthLabel, rateError, type MeterRow } from '../api/bill.ts'
import { formatDate, localDate, toDay } from '../api/format.ts'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'

type Draft = Record<string, { water: string; electric: string }>
const KINDS = ['water', 'electric'] as const
const KIND_LABEL = { water: 'น้ำ', electric: 'ไฟ' }
const BLANK = { water: '', electric: '' }

// เก็บเลขที่กรอกค้างไว้นอกหน้า สลับแท็บหรือเปลี่ยนเมนูแล้วกลับมายังอยู่
let savedDraft: Draft = {}

function defaultDue() {
  const d = new Date()
  return toDay(new Date(d.getFullYear(), d.getMonth() + 1, 5))
}

// ตรวจหนึ่งห้อง: ว่างทั้งคู่ = ยังไม่กรอก (ข้ามได้)
function check(row: MeterRow, d: { water: string; electric: string }) {
  if (!d.water && !d.electric) return { state: 'blank' as const, text: '' }
  for (const k of KINDS) {
    if (!d[k]) return { state: 'error' as const, text: `ยังไม่กรอกเลข${KIND_LABEL[k]}` }
    if (Number(d[k]) < row.prev[k]) return { state: 'error' as const, text: `เลข${KIND_LABEL[k]}น้อยกว่าครั้งก่อน` }
  }
  const high = KINDS.filter((k) => row.lastUnits && Number(d[k]) - row.prev[k] > row.lastUnits[k] * 2)
  return { state: 'ok' as const, text: high.length ? `ใช้${high.map((k) => KIND_LABEL[k]).join('และ')}มากกว่า 2 เท่าของรอบก่อน` : '' }
}

export default function MeterEntry({ onIssued }: { onIssued: (n: number) => void }) {
  const [rows, setRows] = useState<MeterRow[] | null>(null)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Draft>(savedDraft)
  const [rates, setRates] = useState(() => ({ water: String(getRates().water), electric: String(getRates().electric) }))
  const [due, setDue] = useState(defaultDue)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    listMeterRows()
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลมิเตอร์ไม่สำเร็จ'))
  }, [])

  function update(next: Draft) {
    savedDraft = next
    setDraft(next)
    setFormError('')
  }

  if (error) return <p role="alert">{error}</p>
  if (!rows) return <p>กำลังโหลด…</p>
  if (rows.length === 0) return <p className="db-card">ส่งบิล{monthLabel(currentRound())}ครบทุกห้องแล้ว</p>

  const rate = { water: Number(rates.water), electric: Number(rates.electric) }
  const checked = rows.map((row) => {
    const d = draft[row.roomNo] ?? BLANK
    const result = check(row, d)
    const total = result.state === 'ok'
      ? billTotal({
          water: { prev: row.prev.water, curr: Number(d.water), rate: rate.water },
          electric: { prev: row.prev.electric, curr: Number(d.electric), rate: rate.electric },
        })
      : 0
    return { row, d, ...result, total }
  })
  const ready = checked.filter((c) => c.state === 'ok')
  const warned = ready.filter((c) => c.text)
  const floors = [...new Set(checked.map((c) => c.row.roomNo[0]))].map((floor) => ({ floor, items: checked.filter((c) => c.row.roomNo[0] === floor) }))
  const sum = ready.reduce((s, c) => s + c.total, 0)

  function review(e: FormEvent) {
    e.preventDefault()
    const wrong = checked.find((c) => c.state === 'error')
    if (wrong) {
      setFormError(`ห้อง ${wrong.row.roomNo}: ${wrong.text}`)
      document.getElementById(`mt-${wrong.row.roomNo}-${wrong.text.includes(KIND_LABEL.water) ? 'water' : 'electric'}`)?.focus()
      return
    }
    const bad = rateError(rate) || (!due || due < localDate() ? 'วันครบกำหนดต้องเป็นวันนี้หรือหลังจากนี้' : '') || (ready.length === 0 ? 'ยังไม่มีห้องที่กรอกเลขมิเตอร์' : '')
    setFormError(bad)
    if (!bad) dialogRef.current?.showModal()
  }

  async function send() {
    setSaving(true)
    try {
      const n = await issueBills(ready.map((c) => ({ roomNo: c.row.roomNo, water: Number(c.d.water), electric: Number(c.d.electric) })), rate, due)
      update({})
      setRows(await listMeterRows())
      onIssued(n)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ส่งบิลไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      dialogRef.current?.close()
      setSaving(false)
    }
  }

  // TODO: ปุ่มทดลองสำหรับ demo — เอาออกเมื่อต่อ backend จริง
  function fillDemo() {
    const next = { ...draft }
    for (const [i, r] of (rows ?? []).entries()) {
      if (next[r.roomNo]?.water || next[r.roomNo]?.electric) continue
      next[r.roomNo] = { water: String(r.prev.water + 6 + (i % 5)), electric: String(r.prev.electric + 90 + ((i * 7) % 60)) }
    }
    update(next)
  }

  return (
    <form className="bl-entry" onSubmit={review} noValidate>
      <div className="db-card bl-settings">
        {KINDS.map((k) => (
          <div key={k} className="rp-field">
            <label htmlFor={`rate-${k}`}>ค่า{KIND_LABEL[k]} (บาท/หน่วย)</label>
            <input id={`rate-${k}`} type="number" min="0" step="0.01" value={rates[k]} onChange={(e) => { setRates({ ...rates, [k]: e.target.value }); setFormError('') }} />
          </div>
        ))}
        <div className="rp-field">
          <label htmlFor="bl-due">วันครบกำหนด</label>
          <input id="bl-due" type="date" min={localDate()} value={due} onChange={(e) => { setDue(e.target.value); setFormError('') }} />
        </div>
      </div>

      <button type="button" className="pc-sim" onClick={fillDemo}>จำลอง: เติมเลขมิเตอร์ห้องที่ยังว่าง</button>

      <div className="db-card ad-table-wrap">
        <table className="ad-table bl-meters">
          <thead>
            <tr>
              <th scope="col">ห้อง</th>
              <th scope="col"><span className="bl-th is-water"><Icon d={ICON.drop} />มิเตอร์น้ำ</span></th>
              <th scope="col"><span className="bl-th is-electric"><Icon d={ICON.bolt} />มิเตอร์ไฟ</span></th>
              <th scope="col">ยอดเงิน</th>
            </tr>
          </thead>
          <tbody>
            {floors.map(({ floor, items }) => (
              <Fragment key={floor}>
                <tr className="ad-day">
                  <th colSpan={4} scope="rowgroup">ชั้น {floor} <span className="db-muted">กรอกแล้ว {items.filter((c) => c.state === 'ok').length}/{items.length} ห้อง</span></th>
                </tr>
                {items.map(({ row, d, state, text, total }) => (
                  <tr key={row.roomNo} className={state === 'error' ? 'is-bad' : text ? 'is-clash' : undefined}>
                    <td>
                      <strong>{row.roomNo}</strong> <span className="db-muted">{row.name}</span>
                      {text && <p id={`mt-${row.roomNo}-msg`} className={state === 'error' ? 'rp-error' : 'bl-warn'}>{text}</p>}
                    </td>
                    {KINDS.map((k) => (
                      <td key={k}>
                        <span className={`bl-read is-${k}`}>
                          <span>{row.prev[k].toLocaleString('th-TH')}</span>
                          <Icon d={ICON.next} />
                          <input
                            id={`mt-${row.roomNo}-${k}`}
                            className="bl-meter"
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={7}
                            value={d[k]}
                            onChange={(e) => update({ ...draft, [row.roomNo]: { ...d, [k]: e.target.value.replace(/\D/g, '') } })}
                            aria-label={`เลขมิเตอร์${KIND_LABEL[k]}ครั้งนี้ ห้อง ${row.roomNo} ครั้งก่อน ${row.prev[k]}`}
                            aria-describedby={text ? `mt-${row.roomNo}-msg` : undefined}
                          />
                        </span>
                      </td>
                    ))}
                    <td className="bl-num">{state === 'ok' ? <strong>{baht(total)}</strong> : <span className="db-muted">ยังไม่ครบ</span>}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="db-card bl-sendbar">
        <div className="bl-progress">
          <p>กรอกครบ <strong>{ready.length}/{rows.length}</strong> ห้อง · รวม <strong>{baht(sum)}</strong></p>
          <span className="bl-track" aria-hidden="true"><span style={{ width: `${(ready.length / rows.length) * 100}%` }} /></span>
          {formError && <p className="rp-error" role="alert">{formError}</p>}
        </div>
        <button type="submit" className="db-btn db-btn-primary">ตรวจและส่งบิล</button>
      </div>

      <dialog ref={dialogRef} className="ad-dialog" aria-labelledby="bl-send-title">
        <div className="bl-entry">
          <h2 id="bl-send-title">ส่งบิล{monthLabel(currentRound())} {ready.length} ห้อง?</h2>
          <p>ยอดรวม {baht(sum)} · ครบกำหนด {due && formatDate(due)}</p>
          {ready.length < rows.length && <p className="db-muted">อีก {rows.length - ready.length} ห้องยังไม่กรอก ส่งทีหลังได้</p>}
          {warned.length > 0 && <p className="bl-warn">ควรตรวจอีกครั้ง หน่วยสูงผิดปกติ: ห้อง {warned.map((c) => c.row.roomNo).join(', ')}</p>}
          <p className="db-muted">ถ้าส่งผิด ยกเลิกบิลแล้วส่งใหม่ได้ก่อนลูกบ้านจ่าย</p>
          <div className="ad-dialog-actions">
            <button type="button" className="db-btn" onClick={() => dialogRef.current?.close()}>กลับไปแก้</button>
            <button type="button" className="db-btn db-btn-primary" disabled={saving} onClick={send}>{saving ? 'กำลังส่ง…' : 'ส่งบิล'}</button>
          </div>
        </div>
      </dialog>
    </form>
  )
}

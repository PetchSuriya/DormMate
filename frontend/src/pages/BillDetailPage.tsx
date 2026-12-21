import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { baht, billTotal, dueText, getBill, isOverdue, meterCost, monthLabel, slipError, submitSlip, units, type Bill } from '../api/bill.ts'
import { formatDate, formatDateTime } from '../api/format.ts'
import BillStatus from '../components/BillStatus.tsx'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Bills.css'

const STEPS = ['สแกน QR', 'แนบสลิป', 'นิติบุคคลตรวจ']

export default function BillDetailPage() {
  const { user } = useOutletContext<ResidentContext>()
  const { id = '' } = useParams()
  const [bill, setBill] = useState<Bill | null>(null)
  const [error, setError] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const previewRef = useRef('') // ไว้คืนหน่วยความจำรูปตัวอย่างตอนเปลี่ยนรูปหรือออกจากหน้า
  const [dragging, setDragging] = useState(false)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getBill(user, id)
      .then(setBill)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดบิลไม่สำเร็จ'))
  }, [user, id])

  useEffect(() => () => URL.revokeObjectURL(previewRef.current), [])

  function pickFile(f: File | undefined) {
    if (!f) return // กดยกเลิกในหน้าต่างเลือกไฟล์: ใช้รูปเดิมต่อ
    const bad = slipError(f)
    URL.revokeObjectURL(previewRef.current)
    previewRef.current = bad ? '' : URL.createObjectURL(f)
    setPreview(previewRef.current)
    setFormError(bad)
    setFile(bad ? null : f)
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    pickFile(e.dataTransfer.files[0])
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!file) return setFormError((old) => old || 'กรุณาแนบรูปสลิป')
    setBusy(true)
    setFormError('')
    try {
      setBill(await submitSlip(user, id, file))
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ส่งสลิปไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setBusy(false)
    }
  }

  const back = <Link to="/bills" className="rp-back"><Icon d={ICON.back} />บิลของฉัน</Link>
  if (error) return <>{back}<p role="alert">{error}</p></>
  if (!bill) return <p>กำลังโหลด…</p>

  // ขั้นที่กำลังทำ: 0 สแกน, 1 แนบสลิปแล้วยังไม่ส่ง, 2 รอตรวจ, 3 เสร็จ
  const step = bill.status === 'paid' ? 3 : bill.status === 'checking' ? 2 : file ? 1 : 0

  return (
    <>
      <header className="db-top">
        <div>
          {back}
          <h1>บิล{monthLabel(bill.month)}</h1>
          <p className="db-muted">
            ห้อง {bill.roomNo} · {isOverdue(bill) ? 'เกินกำหนด' : 'ครบกำหนด'} {formatDate(bill.dueDate)}
            {bill.status === 'unpaid' && ` (${dueText(bill)})`}
          </p>
        </div>
        <BillStatus bill={bill} />
      </header>

      {bill.rejectReason && (
        <div className="bl-reject">
          <Icon d={ICON.alert} />
          <p><strong>สลิปไม่ผ่านการตรวจ: {bill.rejectReason}</strong><br />กรุณาแนบสลิปใหม่</p>
        </div>
      )}

      <div className="bl-columns">
        <section className="db-card">
          <h2>รายละเอียดบิล</h2>
          <ul className="bl-lines">
            {(['water', 'electric'] as const).map((k) => {
              const m = bill[k]
              return (
                <li key={k} className={`is-${k}`}>
                  <span className="bl-icon" aria-hidden="true"><Icon d={k === 'water' ? ICON.drop : ICON.bolt} /></span>
                  <span className="bl-line-body">
                    <strong>{k === 'water' ? 'ค่าน้ำ' : 'ค่าไฟ'}</strong>
                    <span className="db-muted">เลขมิเตอร์ {m.prev.toLocaleString('th-TH')} ถึง {m.curr.toLocaleString('th-TH')}</span>
                    <span className="db-muted">{units(m).toLocaleString('th-TH')} หน่วย × {m.rate} บาท</span>
                  </span>
                  <strong>{baht(meterCost(m))}</strong>
                </li>
              )
            })}
          </ul>
          <p className="bl-total"><span>รวมทั้งหมด</span><strong>{baht(billTotal(bill))}</strong></p>
        </section>

        <section className="db-card" aria-labelledby="bl-pay">
          <h2 id="bl-pay">{bill.status === 'cancelled' ? 'บิลนี้ถูกยกเลิก' : bill.status === 'unpaid' ? `จ่ายบิล ${baht(billTotal(bill))}` : bill.status === 'checking' ? 'ส่งสลิปแล้ว' : 'ชำระแล้ว'}</h2>
          {bill.paidBy !== 'cash' && bill.status !== 'cancelled' && (
            <ol className="bl-steps">
              {STEPS.map((label, i) => (
                <li key={label} className={i < step ? 'is-past' : i === step ? 'is-now' : undefined} aria-current={i === step ? 'step' : undefined}>
                  <span aria-hidden="true">{i < step ? <Icon d={ICON.check} /> : i + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
          )}

          {bill.status === 'cancelled' ? (
            <div className="bl-pay">
              <p>ไม่ต้องจ่ายบิลนี้ เหตุผล: {bill.cancelReason}</p>
              <p className="db-muted">ถ้าโอนเงินไปแล้ว นำสลิปไปติดต่อสำนักงานนิติบุคคล</p>
            </div>
          ) : bill.status === 'unpaid' ? (
            <form className="bl-pay" onSubmit={handleSubmit} noValidate>
              {/* TODO: ใส่ QR พร้อมเพย์จริงของตึกเมื่อ backend ส่งมาให้ */}
              <div className="bl-qr">QR ของตึก<br />(ตัวอย่าง ยังจ่ายไม่ได้)</div>
              <label
                className={dragging ? 'bl-drop is-over' : 'bl-drop'}
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
              >
                <input id="slip" className="sr-only" type="file" accept="image/jpeg,image/png" onChange={(e) => pickFile(e.target.files?.[0])} aria-invalid={Boolean(formError)} aria-describedby={formError ? 'slip-err' : undefined} />
                {preview ? <img src={preview} alt="ตัวอย่างสลิป" /> : <Icon d={ICON.upload} />}
                <span><strong>{file ? 'เปลี่ยนรูปสลิป' : 'เลือกรูปสลิป'}</strong>{!file && ' หรือลากมาวางที่นี่'}</span>
                <span className="db-muted">{file ? file.name : 'JPG หรือ PNG ไม่เกิน 5 MB'}</span>
              </label>
              {formError && <p id="slip-err" className="rp-error" role="alert">{formError}</p>}
              <button type="submit" className="db-btn db-btn-primary bl-submit" disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งสลิป'}</button>
            </form>
          ) : (
            <div className="bl-pay" role="status">
              <p>{bill.status === 'checking' ? 'รอนิติบุคคลตรวจยอดเงิน' : bill.paidAt && `เมื่อ ${formatDateTime(bill.paidAt)}${bill.paidBy === 'cash' ? ' (เงินสด)' : ''}`}</p>
              {bill.slipUrl && <img className="bl-slip" src={bill.slipUrl} alt="สลิปที่ส่ง" />}
            </div>
          )}
        </section>
      </div>
    </>
  )
}

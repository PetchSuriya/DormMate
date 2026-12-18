import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { cancelRepair, getRepair } from '../api/api.ts'
import { formatDate, formatDateTime, repairNo } from '../api/format.ts'
import { CATEGORY_LABEL, STATUS_LABEL, type Repair, type RepairStatus } from '../api/types.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'

// ลำดับขั้นปกติ — ยกเลิกเป็นทางแยก
const STEPS: RepairStatus[] = ['pending', 'in_progress', 'done']
const STEP_LABEL: Record<RepairStatus, string> = {
  pending: 'แจ้งเรื่องแล้ว',
  in_progress: 'นิติรับเรื่อง กำลังดำเนินการ',
  done: 'ซ่อมเสร็จแล้ว',
  cancelled: 'ยกเลิกคำร้องแล้ว',
}
// ลูกบ้านยกเลิกได้เฉพาะ pending (api-spec: DELETE /repairs/:id)
const CANNOT_CANCEL: Partial<Record<RepairStatus, string>> = {
  in_progress: 'ยกเลิกไม่ได้ เพราะนิติบุคคลรับเรื่องและกำลังดำเนินการแล้ว หากต้องการยกเลิกโปรดติดต่อนิติบุคคล',
  done: 'ยกเลิกไม่ได้ เพราะซ่อมเสร็จแล้ว',
}

export default function RepairDetailPage() {
  const { id = '' } = useParams()
  const [repair, setRepair] = useState<Repair | null>(null)
  const [error, setError] = useState('')
  const [cancelError, setCancelError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    getRepair(id)
      .then(setRepair)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดคำร้องไม่สำเร็จ'))
  }, [id])

  async function confirmCancel() {
    setCancelling(true)
    setCancelError('')
    try {
      setRepair(await cancelRepair(id))
      dialogRef.current?.close()
    } catch (e) {
      setCancelError(e instanceof Error ? e.message : 'ยกเลิกไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setCancelling(false)
    }
  }

  const back = <Link to="/repairs" className="rp-back"><Icon d={ICON.back} />รายการคำร้อง</Link>
  if (error) return <>{back}<p role="alert">{error}</p></>
  if (!repair) return <p>กำลังโหลด…</p>

  const steps = repair.status === 'cancelled' ? (['pending', 'cancelled'] as RepairStatus[]) : STEPS
  const current = steps.indexOf(repair.status)

  return (
    <>
      <header className="db-top">
        <div>
          {back}
          <h1>{repair.title}</h1>
          <p className="db-muted">คำร้อง {repairNo(repair.id)} · แจ้งเมื่อ {formatDate(repair.createdAt)}</p>
        </div>
        <span className={`rp-status rp-status-lg is-${repair.status}`}>{STATUS_LABEL[repair.status]}</span>
      </header>

      <div className="rp-detail">
        <section className="db-card">
          <h2>ข้อมูลคำร้อง</h2>
          <dl className="rp-facts">
            <div><dt>หมวด</dt><dd>{CATEGORY_LABEL[repair.category]}</dd></div>
            <div><dt>ห้อง</dt><dd>{repair.roomNo}</dd></div>
            <div><dt>ผู้แจ้ง</dt><dd>{repair.residentName}</dd></div>
            <div className="rp-full"><dt>รายละเอียด</dt><dd className="rp-text">{repair.detail}</dd></div>
            {repair.adminNote && (
              <div className="rp-full"><dt>หมายเหตุจากนิติบุคคล</dt><dd className="rp-text">{repair.adminNote}</dd></div>
            )}
          </dl>

          {repair.status === 'pending' && (
            <div>
              <button type="button" className="db-btn rp-btn-danger" onClick={() => dialogRef.current?.showModal()}>
                ยกเลิกคำร้อง
              </button>
            </div>
          )}
          {CANNOT_CANCEL[repair.status] && <p className="db-muted rp-note">{CANNOT_CANCEL[repair.status]}</p>}
        </section>

        <section className="db-card">
          <h2>ความคืบหน้า</h2>
          <ol className="rp-timeline">
            {steps.map((s, i) => (
              <li key={s} className={i < current ? 'is-past' : i === current ? `is-current is-${s}` : undefined}>
                <p>{STEP_LABEL[s]}</p>
                {i === 0 && <span className="db-muted">{formatDateTime(repair.createdAt)}</span>}
                {i > 0 && i === current && <span className="db-muted">{formatDateTime(repair.updatedAt)}</span>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <dialog ref={dialogRef} className="rp-dialog" aria-labelledby="cancel-title" onClose={() => setCancelError('')}>
        <h2 id="cancel-title">ยกเลิกคำร้องนี้?</h2>
        <p>"{repair.title}" จะถูกยกเลิก และนิติบุคคลจะไม่ดำเนินการต่อ ย้อนกลับไม่ได้</p>
        {cancelError && <p className="rp-error" role="alert">{cancelError}</p>}
        <div className="rp-actions">
          <button type="button" className="db-btn" onClick={() => dialogRef.current?.close()} autoFocus>
            ไม่ยกเลิก
          </button>
          <button type="button" className="db-btn rp-btn-danger-solid" onClick={confirmCancel} disabled={cancelling}>
            {cancelling ? 'กำลังยกเลิก…' : 'ยืนยันยกเลิก'}
          </button>
        </div>
      </dialog>
    </>
  )
}

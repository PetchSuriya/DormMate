import { useState } from 'react'
import { approveSlip, baht, billTotal, cancelBill, cancelProblem, currentRound, dueText, isOverdue, meterCost, monthLabel, recordCash, rejectSlip, units, type Bill } from '../api/bill.ts'
import { formatDate, formatDateTime } from '../api/format.ts'
import { occupantOf } from '../api/room.ts'
import BillStatus from './BillStatus.tsx'

const REASONS = {
  reject: ['ยอดในสลิปไม่ตรงกับยอดบิล', 'รูปสลิปไม่ชัด', 'ไม่พบเงินเข้าบัญชี'],
  cancel: ['กรอกเลขมิเตอร์ผิด', 'ตั้งราคาต่อหน่วยผิด', 'ส่งบิลผิดรอบ'],
}

// แผงรายละเอียดบิลฝั่งนิติ — ผู้เรียกใส่ key={bill.id} เปลี่ยนบิลแล้วฟอร์มเริ่มใหม่
export default function BillPanel({ bill, onDone }: { bill: Bill; onDone: (message: string) => void }) {
  const [mode, setMode] = useState<'view' | 'reject' | 'cash' | 'cancel'>('view')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const total = baht(billTotal(bill))

  async function run(action: () => Promise<Bill>, message: string) {
    setSaving(true)
    setError('')
    try {
      await action()
      setMode('view')
      onDone(message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSaving(false)
    }
  }
  const paidMessage = `บิลห้อง ${bill.roomNo} ชำระแล้ว ${total}`
  const thisRound = bill.month === currentRound()
  const blocked = cancelProblem(bill)
  function submitReason() {
    if (!reason.trim()) return setError('กรุณาใส่เหตุผล')
    if (mode === 'cancel')
      return void run(
        () => cancelBill(bill.id, reason),
        `ยกเลิกบิลห้อง ${bill.roomNo} แล้ว ${thisRound ? 'กรอกเลขใหม่ได้ที่ "กรอกมิเตอร์และส่งบิล"' : 'หน่วยที่ใช้จะไปรวมในบิลรอบถัดไป'}`,
      )
    void run(() => rejectSlip(bill.id, reason), `ตีสลิปห้อง ${bill.roomNo} กลับแล้ว ลูกบ้านจะเห็นเหตุผลในหน้าบิล`)
  }
  const cancel = <button type="button" className="db-btn ad-advance-btn" onClick={() => { setMode('view'); setError('') }}>กลับ</button>

  return (
    <>
      <div className="ad-detail-head">
        <div>
          <p className="db-muted">{monthLabel(bill.month)}</p>
          <h2>ห้อง {bill.roomNo} {occupantOf(bill.roomNo)}</h2>
        </div>
        <BillStatus bill={bill} />
      </div>

      <div className="bl-panel-sum">
        <p className="bl-amount">{total}</p>
        <p>น้ำ {units(bill.water)} หน่วย {baht(meterCost(bill.water))}</p>
        <p>ไฟ {units(bill.electric)} หน่วย {baht(meterCost(bill.electric))}</p>
        <p className="db-muted">{isOverdue(bill) ? 'เกินกำหนด' : 'ครบกำหนด'} {formatDate(bill.dueDate)}{bill.status === 'unpaid' && ` (${dueText(bill)})`}</p>
      </div>

      {bill.rejectReason && <div className="ad-note-sent is-reject"><h3>ตีสลิปกลับแล้ว รอส่งใหม่</h3><p>{bill.rejectReason}</p></div>}
      {bill.slipUrl && <img className="bl-slip" src={bill.slipUrl} alt={`สลิปของห้อง ${bill.roomNo}`} />}

      {bill.status === 'paid' && <p className="ad-closed">ชำระแล้ว{bill.paidBy === 'cash' ? 'ด้วยเงินสด' : ''} เมื่อ {bill.paidAt && formatDateTime(bill.paidAt)}</p>}

      {bill.status === 'checking' && mode === 'view' && (
        <div className="ad-advance">
          <p>เช็กในบัญชีธนาคารว่าเงินเข้า {total} ก่อนยืนยัน</p>
          <div className="bl-decide">
            <button type="button" className="db-btn ad-advance-btn ad-btn-danger" onClick={() => setMode('reject')}>ตีกลับ</button>
            <button type="button" className="db-btn db-btn-primary ad-advance-btn" disabled={saving} onClick={() => run(() => approveSlip(bill.id), paidMessage)}>{saving ? 'กำลังบันทึก…' : 'เงินเข้าแล้ว'}</button>
          </div>
        </div>
      )}

      {bill.cancelReason && <div className="ad-note-sent is-reject"><h3>ยกเลิกบิลแล้ว (ลูกบ้านเห็นเหตุผลนี้)</h3><p>{bill.cancelReason}</p></div>}

      {(mode === 'reject' || mode === 'cancel') && (
        <div className="ad-advance">
          {mode === 'cancel' && (
            <p>ลูกบ้านจะไม่ต้องจ่ายบิลนี้ {thisRound ? 'และห้องนี้จะกลับไปอยู่ในหน้ากรอกมิเตอร์ให้ส่งใหม่' : 'และหน่วยที่ใช้จะไปรวมในบิลรอบถัดไป'}</p>
          )}
          <div className="rp-field">
            <label htmlFor="bl-reason">เหตุผล (ลูกบ้านจะเห็นข้อความนี้)</label>
            <div className="ad-reasons">
              {REASONS[mode].map((r) => (
                <button key={r} type="button" className="ad-reason" aria-pressed={reason === r} onClick={() => { setReason(r); setError('') }}>{r}</button>
              ))}
            </div>
            <textarea id="bl-reason" rows={3} maxLength={200} value={reason} onChange={(e) => { setReason(e.target.value); setError('') }} placeholder="เลือกเหตุผลด้านบน หรือพิมพ์เอง" aria-invalid={Boolean(error)} />
          </div>
          <div className="bl-decide">
            {cancel}
            <button type="button" className="db-btn ad-btn-danger-solid ad-advance-btn" disabled={saving} onClick={submitReason}>{saving ? 'กำลังบันทึก…' : mode === 'cancel' ? 'ยืนยันยกเลิก' : 'ยืนยันตีกลับ'}</button>
          </div>
        </div>
      )}

      {bill.status === 'unpaid' && mode !== 'cancel' && (
        <div className="ad-advance">
          {mode === 'cash' ? (
            <>
              <p>ได้รับเงินสด {total} ครบแล้วใช่ไหม</p>
              <div className="bl-decide">
                {cancel}
                <button type="button" className="db-btn db-btn-primary ad-advance-btn" disabled={saving} onClick={() => run(() => recordCash(bill.id), paidMessage)}>{saving ? 'กำลังบันทึก…' : 'ได้รับแล้ว'}</button>
              </div>
            </>
          ) : (
            <>
              <button type="button" className="db-btn ad-advance-btn" onClick={() => setMode('cash')}>บันทึกรับเงินสด</button>
              <button type="button" className="ad-reject-btn bl-cancel" disabled={Boolean(blocked)} aria-describedby={blocked ? 'bl-blocked' : undefined} onClick={() => setMode('cancel')}>ยกเลิกบิลที่ส่งผิด</button>
              {blocked && <p id="bl-blocked" className="db-muted">{blocked}</p>}
            </>
          )}
        </div>
      )}

      {error && <p className="rp-error" role="alert">{error}</p>}
    </>
  )
}

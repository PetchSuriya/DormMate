import { formatDate } from '../api/format.ts'
import { CONTRACT_STATE_LABEL, contractInfo, type Contract } from '../api/room.ts'

// กล่องสัญญาเช่า: วันที่เหลือ + เส้นเวลา วันเริ่ม → วันนี้ → วันสิ้นสุด
export default function ContractBox({ contract }: { contract: Contract }) {
  const { daysLeft, progress, state } = contractInfo(contract)
  const pct = progress * 100
  return (
    <div className="rm-contract">
      <div className="rm-contract-head">
        <p className="rm-days">
          {state === 'expired' ? 'หมดสัญญาแล้ว' : <>เหลือ <strong>{daysLeft}</strong> วัน</>}
        </p>
        <span className={`rm-pill is-${state}`}>{CONTRACT_STATE_LABEL[state]}</span>
      </div>
      <div className={`rm-line is-${state}`} role="img" aria-label={`ผ่านไปแล้ว ${Math.round(pct)}% ของสัญญา`}>
        <span className="rm-line-fill" style={{ width: `${pct}%` }} />
        <span className="rm-line-now" style={{ left: `${pct}%` }} />
        {/* ป้าย "วันนี้" ไม่ให้ล้นขอบเมื่ออยู่ใกล้ปลายเส้น */}
        <span className="rm-line-label" style={{ left: `${Math.min(92, Math.max(8, pct))}%` }}>วันนี้</span>
      </div>
      <dl className="rm-line-ends">
        <div><dt>เริ่มสัญญา</dt><dd>{formatDate(contract.start)}</dd></div>
        <div><dt>สิ้นสุดสัญญา</dt><dd>{formatDate(contract.end)}</dd></div>
      </dl>
    </div>
  )
}

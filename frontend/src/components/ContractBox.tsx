import { formatDate } from '../api/format.ts'
import { CONTRACT_STATE_LABEL, contractInfo, type Contract } from '../api/room.ts'

// กล่องสัญญาเช่า: วันที่เหลือ + แถบความคืบหน้า + วันเริ่ม/สิ้นสุด
export default function ContractBox({ contract }: { contract: Contract }) {
  const { daysLeft, progress, state } = contractInfo(contract)
  return (
    <div className="rm-contract">
      <div className="rm-contract-head">
        <p className="rm-days">
          {state === 'expired' ? 'หมดสัญญาแล้ว' : <>เหลือ <strong>{daysLeft}</strong> วัน</>}
        </p>
        <span className={`rm-pill is-${state}`}>{CONTRACT_STATE_LABEL[state]}</span>
      </div>
      <div className={`rm-bar is-${state}`} aria-hidden="true">
        <span style={{ width: `${progress * 100}%` }} />
      </div>
      <dl className="rm-facts rm-facts-2">
        <div><dt>วันเริ่มสัญญา</dt><dd>{formatDate(contract.start)}</dd></div>
        <div><dt>วันสิ้นสุดสัญญา</dt><dd>{formatDate(contract.end)}</dd></div>
      </dl>
    </div>
  )
}

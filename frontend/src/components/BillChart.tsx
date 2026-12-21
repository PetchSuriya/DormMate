import { baht, billTotal, meterCost, monthLabel, type Bill } from '../api/bill.ts'
import './RepairCharts.css'

const MONTHS = 6
const shortMonth = (month: string) => new Date(month + '-01T00:00').toLocaleDateString('th-TH', { month: 'short' })

// ยอดย้อนหลังแยกน้ำ/ไฟ แท่งซ้อน — รับบิลเรียงใหม่ไปเก่า แสดงเก่าไปใหม่
export default function BillChart({ bills }: { bills: Bill[] }) {
  const shown = bills.slice(0, MONTHS).reverse()
  const max = Math.max(1, ...shown.map(billTotal))
  return (
    <section className="db-card ch-card bl-chart" aria-labelledby="bl-chart-title">
      <h2 id="bl-chart-title">ยอด {shown.length} เดือนล่าสุด (บาท)</h2>
      <ul className="ch-legend">
        <li><span className="ch-key bl-water" />ค่าน้ำ</li>
        <li><span className="ch-key bl-electric" />ค่าไฟ</li>
      </ul>
      <ol className="bl-bars">
        {shown.map((b) => (
          <li key={b.id} className="ch-week bl-bar" tabIndex={0} aria-label={`${monthLabel(b.month)} ค่าน้ำ ${baht(meterCost(b.water))} ค่าไฟ ${baht(meterCost(b.electric))}`}>
            <span className="bl-bar-total" aria-hidden="true">{billTotal(b).toLocaleString('th-TH')}</span>
            <span className="bl-stack" style={{ height: `calc((100% - 26px) * ${billTotal(b) / max})` }}>
              <span className="bl-water" style={{ flexGrow: meterCost(b.water) }} />
              <span className="bl-electric" style={{ flexGrow: meterCost(b.electric) }} />
            </span>
            <span className="ch-week-label" aria-hidden="true">{shortMonth(b.month)}</span>
            <span className="ch-tip" aria-hidden="true">
              <span>{monthLabel(b.month)}</span>
              <span><i className="bl-water" />ค่าน้ำ <b>{baht(meterCost(b.water))}</b></span>
              <span><i className="bl-electric" />ค่าไฟ <b>{baht(meterCost(b.electric))}</b></span>
            </span>
          </li>
        ))}
      </ol>
      <details className="ch-table">
        <summary>ดูเป็นตาราง</summary>
        <table>
          <thead><tr><th scope="col">เดือน</th><th scope="col">ค่าน้ำ</th><th scope="col">ค่าไฟ</th></tr></thead>
          <tbody>
            {shown.map((b) => (
              <tr key={b.id}><th scope="row">{monthLabel(b.month)}</th><td>{baht(meterCost(b.water))}</td><td>{baht(meterCost(b.electric))}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

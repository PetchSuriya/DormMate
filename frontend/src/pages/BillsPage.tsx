import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { baht, billTotal, dueText, isOverdue, listMyBills, meterCost, monthLabel, units, type Bill } from '../api/bill.ts'
import { formatDate } from '../api/format.ts'
import BillChart from '../components/BillChart.tsx'
import BillStatus from '../components/BillStatus.tsx'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Bills.css'

// การ์ดค่าน้ำ/ค่าไฟของบิลล่าสุด เทียบหน่วยกับรอบก่อน
function UsageCard({ kind, bill, before }: { kind: 'water' | 'electric'; bill: Bill; before?: Bill }) {
  const used = units(bill[kind])
  const diff = before ? used - units(before[kind]) : null
  return (
    <section className={`db-card bl-usage is-${kind}`}>
      <span className="bl-icon" aria-hidden="true"><Icon d={kind === 'water' ? ICON.drop : ICON.bolt} /></span>
      <div>
        <h2>{kind === 'water' ? 'ค่าน้ำ' : 'ค่าไฟ'}</h2>
        <p className="bl-usage-cost">{baht(meterCost(bill[kind]))}</p>
      </div>
      <p className="bl-usage-units">
        <span>ใช้ <strong>{used.toLocaleString('th-TH')}</strong> หน่วย</span>
        {diff !== null && <span className="db-muted">{diff > 0 ? `▲ มากกว่ารอบก่อน ${diff} หน่วย` : diff < 0 ? `▼ น้อยกว่ารอบก่อน ${-diff} หน่วย` : 'เท่ารอบก่อน'}</span>}
      </p>
    </section>
  )
}

export default function BillsPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [bills, setBills] = useState<Bill[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listMyBills(user)
      .then(setBills)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดบิลไม่สำเร็จ'))
  }, [user])

  const active = (bills ?? []).filter((b) => b.status !== 'cancelled')
  const unpaid = (bills ?? []).filter((b) => b.status === 'unpaid')
  const checking = (bills ?? []).some((b) => b.status === 'checking')
  const next = unpaid.at(-1) // เรียงใหม่ไปเก่า ใบท้ายสุดจึงครบกำหนดก่อน
  const late = Boolean(next && isOverdue(next))

  return (
    <>
      <header className="db-top">
        <div>
          <h1>บิลของฉัน</h1>
          <p className="db-muted">ค่าน้ำและค่าไฟของห้อง {user.roomNo}</p>
        </div>
      </header>

      {error ? (
        <p role="alert">{error}</p>
      ) : !bills ? (
        <p>กำลังโหลด…</p>
      ) : bills.length === 0 ? (
        <div className="db-card rp-empty">
          <h2>ยังไม่มีบิล</h2>
          <p className="db-muted">เมื่อนิติบุคคลส่งบิลค่าน้ำค่าไฟ จะแสดงที่นี่</p>
        </div>
      ) : (
        <>
          {next ? (
            <section className={late ? 'bl-hero is-late' : 'bl-hero'}>
              <div>
                <h2>ยอดที่ต้องจ่าย{unpaid.length > 1 && ` รวม ${unpaid.length} บิล`}</h2>
                <p className="bl-amount">{baht(unpaid.reduce((sum, b) => sum + billTotal(b), 0))}</p>
                <p className="bl-hero-due">
                  <Icon d={late ? ICON.alert : ICON.clock} />
                  {late ? 'เกินกำหนด' : 'ครบกำหนด'} {formatDate(next.dueDate)} ({dueText(next)})
                </p>
              </div>
              <Link to={`/bills/${next.id}`} className="db-btn">จ่ายบิล{monthLabel(next.month)}</Link>
            </section>
          ) : (
            <section className="bl-hero is-clear">
              <span className="bl-hero-mark" aria-hidden="true"><Icon d={checking ? ICON.clock : ICON.check} /></span>
              <div>
                <h2>ไม่มียอดที่ต้องจ่าย</h2>
                <p>{checking ? 'ส่งสลิปแล้ว รอนิติบุคคลตรวจ' : 'จ่ายครบทุกบิลแล้ว'}</p>
              </div>
            </section>
          )}

          {active[0] && (
            <>
              <h2>รอบล่าสุด {monthLabel(active[0].month)}</h2>
              <div className="bl-usages">
                <UsageCard kind="water" bill={active[0]} before={active[1]} />
                <UsageCard kind="electric" bill={active[0]} before={active[1]} />
              </div>
            </>
          )}

          <div className="bl-columns">
            {active[0] && <BillChart bills={active} />}
            <section className="db-card" aria-labelledby="bl-all">
              <h2 id="bl-all">บิลทั้งหมด</h2>
              <ul className="bl-history">
                {bills.map((b) => (
                  <li key={b.id}>
                    <Link to={`/bills/${b.id}`} className="bl-row">
                      <span>
                        <strong>{monthLabel(b.month)}</strong>
                        <span className="db-muted">ครบกำหนด {formatDate(b.dueDate)}</span>
                      </span>
                      <span className="bl-row-side">
                        {b.status === 'cancelled' ? <s className="db-muted">{baht(billTotal(b))}</s> : <strong>{baht(billTotal(b))}</strong>}
                        <BillStatus bill={b} />
                      </span>
                      <Icon d={ICON.next} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </>
  )
}

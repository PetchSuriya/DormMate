import type { RepairStats, WeekStat } from '../api/repairStats.ts'
import { CATEGORY_LABEL } from '../api/types.ts'
import CategoryIcon from './CategoryIcon.tsx'
import './RepairCharts.css'

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
const range = (w: WeekStat) => `${shortDate(w.start)} – ${shortDate(w.end)}`
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)

const STEP = 5 // ระยะเส้นแกน

export function WeeklyChart({ weeks }: { weeks: WeekStat[] }) {
  const created = sum(weeks.map((w) => w.created))
  const done = sum(weeks.map((w) => w.done))
  const max = Math.max(STEP, Math.ceil(Math.max(...weeks.flatMap((w) => [w.created, w.done])) / STEP) * STEP)
  const ticks = Array.from({ length: max / STEP + 1 }, (_, i) => i * STEP)
  const diff = created - done

  return (
    <section className="db-card ch-card" aria-labelledby="ch-weekly">
      <div className="ch-head">
        <h2 id="ch-weekly">คำร้องเข้าใหม่และซ่อมเสร็จ</h2>
        <span className="ch-sample">ข้อมูลสมมติ</span>
      </div>
      <p className="db-muted">
        {weeks.length} สัปดาห์ล่าสุด เข้าใหม่ {created} ซ่อมเสร็จ {done}{' '}
        {diff > 0 ? `งานค้างเพิ่มขึ้น ${diff} รายการ` : diff < 0 ? `งานค้างลดลง ${-diff} รายการ` : 'งานค้างเท่าเดิม'}
      </p>
      <ul className="ch-legend">
        <li><span className="ch-key is-created" />เข้าใหม่</li>
        <li><span className="ch-key is-done" />ซ่อมเสร็จ</li>
      </ul>

      <div className="ch-plot">
        {ticks.map((t) => (
          <span key={t} className="ch-tick" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden="true"><span>{t}</span></span>
        ))}
        <ol className="ch-weeks">
          {weeks.map((w) => (
            <li key={w.start} className="ch-week" tabIndex={0} aria-label={`${range(w)} เข้าใหม่ ${w.created} ซ่อมเสร็จ ${w.done}`}>
              <span className="ch-bar is-created" style={{ height: `${(w.created / max) * 100}%` }} />
              <span className="ch-bar is-done" style={{ height: `${(w.done / max) * 100}%` }} />
              <span className="ch-week-label" aria-hidden="true">{shortDate(w.end)}</span>
              <span className="ch-tip" aria-hidden="true">
                <span>{range(w)}</span>
                <span><i className="is-created" /><b>{w.created}</b> เข้าใหม่</span>
                <span><i className="is-done" /><b>{w.done}</b> ซ่อมเสร็จ</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <details className="ch-table">
        <summary>ดูเป็นตาราง</summary>
        <table>
          <thead><tr><th scope="col">สัปดาห์</th><th scope="col">เข้าใหม่</th><th scope="col">ซ่อมเสร็จ</th></tr></thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.start}><th scope="row">{range(w)}</th><td>{w.created}</td><td>{w.done}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

// ทุกแท่งมีชื่อและจำนวนกำกับครบ จึงไม่ต้องมี tooltip หรือตารางแยก
export function CategoryChart({ categories }: { categories: RepairStats['categories'] }) {
  const max = Math.max(1, ...categories.map((c) => c.count))
  return (
    <section className="db-card ch-card" aria-labelledby="ch-category">
      <div className="ch-head">
        <h2 id="ch-category">ประเภทที่แจ้งบ่อย</h2>
        <span className="ch-sample">ข้อมูลสมมติ</span>
      </div>
      <p className="db-muted">4 สัปดาห์ล่าสุด รวม {sum(categories.map((c) => c.count))} คำร้อง</p>
      <ul className="ch-cats">
        {categories.map(({ category, count }) => (
          <li key={category}>
            <CategoryIcon category={category} size="sm" />
            <span>{CATEGORY_LABEL[category]}</span>
            <span className="ch-cat-track">
              <span className="ch-cat-bar" style={{ width: `${(count / max) * 100}%` }} aria-hidden="true" />
              <b>{count}</b>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

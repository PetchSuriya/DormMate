import { useRef, useState, type FormEvent } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { createRepair } from '../api/api.ts'
import { repairNo } from '../api/format.ts'
import { CATEGORIES, CATEGORY_LABEL, STATUS_LABEL, type Category, type Repair } from '../api/types.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'

type Field = 'category' | 'title' | 'detail'

// กติกาเดียวกับ backend (api-spec: POST /repairs)
function validate(category: Category | '', title: string, detail: string) {
  const errors: Partial<Record<Field, string>> = {}
  if (!category) errors.category = 'กรุณาเลือกหมวด'
  if (title.trim().length < 3) errors.title = 'กรุณากรอกหัวข้ออย่างน้อย 3 ตัวอักษร'
  if (detail.trim().length < 5) errors.detail = 'กรุณาอธิบายปัญหาอย่างน้อย 5 ตัวอักษร'
  return errors
}

export default function NewRepairPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [category, setCategory] = useState<Category | ''>('')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [created, setCreated] = useState<Repair | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const clear = (...fs: Field[]) => setErrors((e) => { const n = { ...e }; fs.forEach((f) => delete n[f]); return n })

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found = validate(category, title, detail)
    setErrors(found)
    setServerError('')
    const first = (['category', 'title', 'detail'] as Field[]).find((f) => found[f])
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus()
      return
    }
    setSubmitting(true)
    try {
      setCreated(await createRepair({ category: category as Category, title: title.trim(), detail: detail.trim() }))
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'ส่งคำร้องไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSubmitting(false)
    }
  }

  if (created) {
    return (
      <section className="db-card rp-done" aria-live="polite">
        <span className="rp-done-mark"><Icon d={ICON.check} /></span>
        <h1>ส่งคำร้องแล้ว</h1>
        <p>
          คำร้อง {repairNo(created.id)} · <span className="rp-status is-pending">{STATUS_LABEL.pending}</span> · แจ้งนิติบุคคลแล้ว
        </p>
        <div className="rp-actions">
          <Link to={`/repairs/${created.id}`} className="db-btn db-btn-primary">ดูคำร้อง</Link>
          <Link to="/repairs" className="db-btn">กลับไปรายการ</Link>
        </div>
      </section>
    )
  }

  return (
    <>
      <header className="db-top">
        <div>
          <Link to="/repairs" className="rp-back"><Icon d={ICON.back} />รายการคำร้อง</Link>
          <h1>แจ้งซ่อมใหม่</h1>
        </div>
      </header>

      <form ref={formRef} className="db-card rp-form" onSubmit={handleSubmit} noValidate>
        <dl className="rp-who">
          <div><dt>ห้อง</dt><dd>{user.roomNo}</dd></div>
          <div><dt>ผู้แจ้ง</dt><dd>{user.name}</dd></div>
        </dl>

        <fieldset className="rp-field" aria-describedby={errors.category ? 'err-category' : undefined}>
          <legend>หมวด</legend>
          <div className="rp-chips">
            {CATEGORIES.map((c, i) => (
              <label key={c} className="rp-chip">
                <input
                  type="radio"
                  name="category"
                  value={c}
                  checked={category === c}
                  onChange={() => { setCategory(c); clear('category') }}
                  data-field={i === 0 ? 'category' : undefined}
                />
                {CATEGORY_LABEL[c]}
              </label>
            ))}
          </div>
          {errors.category && <p id="err-category" className="rp-error">{errors.category}</p>}
        </fieldset>

        <div className="rp-field">
          <label htmlFor="title">หัวข้อ</label>
          <input
            id="title"
            data-field="title"
            value={title}
            maxLength={100}
            placeholder="เช่น แอร์ไม่เย็น"
            onChange={(e) => { setTitle(e.target.value); clear('title') }}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'err-title' : undefined}
          />
          {errors.title && <p id="err-title" className="rp-error">{errors.title}</p>}
        </div>

        <div className="rp-field">
          <label htmlFor="detail">รายละเอียด</label>
          <textarea
            id="detail"
            data-field="detail"
            rows={5}
            value={detail}
            maxLength={1000}
            placeholder="อาการ จุดที่เสีย เวลาที่สะดวกให้ช่างเข้า"
            onChange={(e) => { setDetail(e.target.value); clear('detail') }}
            aria-invalid={Boolean(errors.detail)}
            aria-describedby={errors.detail ? 'err-detail' : undefined}
          />
          {errors.detail && <p id="err-detail" className="rp-error">{errors.detail}</p>}
        </div>

        {serverError && <p className="rp-error" role="alert">{serverError}</p>}

        <div className="rp-actions">
          <button type="submit" className="db-btn db-btn-primary" disabled={submitting}>
            {submitting ? 'กำลังส่ง…' : 'ส่งคำร้อง'}
          </button>
          <Link to="/repairs" className="db-btn">ยกเลิก</Link>
        </div>
      </form>
    </>
  )
}

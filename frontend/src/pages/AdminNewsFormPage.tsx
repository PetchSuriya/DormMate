import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  BODY_MAX,
  FLOORS,
  IMAGE_MAX_BYTES,
  NEWS_CATEGORIES,
  NEWS_CATEGORY_LABEL,
  TITLE_MAX,
  audienceCount,
  audienceLabel,
  getNews,
  parseRooms,
  pinnedCount,
  saveNews,
  validateNews,
  type Audience,
  type News,
  type NewsCategory,
  type NewsField,
  type NewsInput,
} from '../api/news.ts'
import { formatDate, formatDateTime } from '../api/format.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import type { NewsNotice } from './AdminNewsPage.tsx'
import './Repairs.css'
import './Admin.css'

type AudKind = Audience['kind']
type Errors = Partial<Record<NewsField | 'image', string>>
// ลำดับช่องในฟอร์ม ใช้เลื่อนโฟกัสไปช่องแรกที่ผิด
const FIELD_ORDER: (keyof Errors)[] = ['title', 'category', 'body', 'audience', 'image', 'publishAt', 'pinned']
const FIELD_ID: Record<keyof Errors, string> = {
  title: 'nf-title', category: 'nf-cat-maintenance', body: 'nf-body', audience: 'nf-aud-all',
  image: 'nf-image', publishAt: 'nf-when-at', pinned: 'nf-pinned',
}

// datetime-local ใช้เวลาเครื่อง: "YYYY-MM-DDTHH:MM"
const toLocalInput = (d: Date) => {
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
const tomorrowNine = () => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(9, 0, 0, 0)
  return toLocalInput(d)
}

export default function AdminNewsFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<News | null>(null)
  const [loadError, setLoadError] = useState('')

  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<NewsCategory | ''>('')
  const [body, setBody] = useState('')
  const [audKind, setAudKind] = useState<AudKind>('all')
  const [floors, setFloors] = useState<number[]>([])
  const [roomsText, setRoomsText] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [image, setImage] = useState('')
  const [when, setWhen] = useState<'now' | 'schedule'>('now')
  const [publishAt, setPublishAt] = useState(tomorrowNine)
  const [pinned, setPinned] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const resendRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)

  const editingPublished = loaded?.status === 'published'

  useEffect(() => {
    if (!id) return titleRef.current?.focus()
    getNews(id)
      .then((n) => {
        setLoaded(n)
        setTitle(n.title)
        setCategory(n.category)
        setBody(n.body)
        setAudKind(n.audience.kind)
        if (n.audience.kind === 'floors') setFloors(n.audience.floors)
        if (n.audience.kind === 'rooms') setRoomsText(n.audience.rooms.join(', '))
        setUrgent(n.urgent)
        setImage(n.image)
        setPinned(n.pinned)
        if (n.status === 'scheduled') {
          setWhen('schedule')
          setPublishAt(toLocalInput(new Date(n.publishAt)))
        }
      })
      .catch((e: unknown) => setLoadError(e instanceof Error ? e.message : 'โหลดประกาศไม่สำเร็จ'))
  }, [id])

  const audience: Audience =
    audKind === 'all' ? { kind: 'all' } : audKind === 'floors' ? { kind: 'floors', floors } : { kind: 'rooms', rooms: parseRooms(roomsText) }
  const recipients = audienceCount(audience)

  const input = (status: NewsInput['status']): NewsInput => ({
    title, body, category, audience, urgent, image, pinned, status,
    publishAt: status === 'scheduled' ? new Date(publishAt).toISOString() : undefined,
  })

  // แก้ช่องไหน ล้างข้อความผิดของช่องนั้น
  const clear = (f: keyof Errors) => setErrors((e) => ({ ...e, [f]: undefined }))

  function check(status: NewsInput['status']) {
    const found: Errors = { ...validateNews(input(status), pinnedCount(id)), image: errors.image }
    setErrors(found)
    const first = FIELD_ORDER.find((f) => found[f])
    // ผู้รับผิด: โฟกัสช่องที่ต้องแก้ (ช่องเลขห้อง / ปุ่มชั้นแรก) แทนตัวเลือกกลุ่ม
    const target =
      first === 'audience' && audKind === 'rooms' ? document.getElementById('nf-rooms')
      : first === 'audience' && audKind === 'floors' ? document.querySelector<HTMLElement>('.ad-floor')
      : first ? document.getElementById(FIELD_ID[first]) : null
    target?.focus()
    return !first
  }

  async function save(status: NewsInput['status'], resend = true) {
    setSaving(true)
    setSaveError('')
    try {
      const n = await saveNews(input(status), id, resend)
      const t = `"${n.title}"`
      const notice =
        editingPublished
          ? resend ? `แก้ไข ${t} แล้ว · ส่งแจ้งเตือนลูกบ้าน ${recipients} ห้องอีกครั้งแล้ว` : `แก้ไข ${t} แล้ว · ไม่ได้ส่งแจ้งเตือนซ้ำ`
          : n.status === 'published' ? `เผยแพร่ ${t} แล้ว · ระบบแจ้งเตือนลูกบ้าน ${recipients} ห้องแล้ว`
          : n.status === 'scheduled' ? `ตั้งเวลาเผยแพร่ ${t} ${formatDateTime(n.publishAt)} น. แล้ว · ระบบจะแจ้งเตือนลูกบ้าน ${recipients} ห้องเมื่อถึงเวลา`
          : `บันทึกฉบับร่าง ${t} แล้ว · ยังไม่ส่งถึงลูกบ้าน`
      navigate('/admin/news', { state: { notice, id: n.id } satisfies NewsNotice })
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ กรุณาลองใหม่')
      setSaving(false)
    }
  }

  function handlePublish(e: FormEvent) {
    e.preventDefault()
    const status = editingPublished ? 'published' : when === 'schedule' ? 'scheduled' : 'published'
    if (!check(status)) return
    if (editingPublished) resendRef.current?.showModal()
    else save(status)
  }

  function handleDraft() {
    if (check('draft')) save('draft')
  }

  function handleImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > IMAGE_MAX_BYTES) {
      setErrors((x) => ({ ...x, image: 'รองรับเฉพาะ jpg/png ไม่เกิน 5MB' }))
      return
    }
    clear('image')
    // shortcut: เก็บเป็น object URL ในเครื่อง หายเมื่อรีเฟรช — ต่อ backend แล้วอัปโหลดไฟล์จริง
    setImage(URL.createObjectURL(file))
  }

  function toggleFloor(f: number) {
    setFloors((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]))
    clear('audience')
  }

  if (loadError) return <p role="alert">{loadError}</p>
  if (id && !loaded) return <p>กำลังโหลด…</p>

  const previewDate = editingPublished ? loaded!.publishAt : when === 'schedule' && publishAt ? new Date(publishAt).toISOString() : new Date().toISOString()
  const err = (f: keyof Errors) => errors[f] && <p id={`${FIELD_ID[f]}-err`} className="rp-error">{errors[f]}</p>
  const described = (f: keyof Errors, extra?: string) => [errors[f] ? `${FIELD_ID[f]}-err` : '', extra ?? ''].join(' ').trim() || undefined

  return (
    <>
      <header className="db-top">
        <div>
          <p className="db-muted"><Link to="/admin/news">ข่าวสาร</Link> / {id ? 'แก้ไขประกาศ' : 'เขียนประกาศใหม่'}</p>
          <h1>{id ? `แก้ไขประกาศ ${loaded?.no}` : 'เขียนประกาศใหม่'}</h1>
        </div>
      </header>

      <div className="ad-nform">
        <form className="db-card ad-panel ad-nform-main" onSubmit={handlePublish} noValidate>
          <div className="rp-field">
            <label htmlFor="nf-title">หัวข้อ <span aria-hidden="true">*</span></label>
            <input
              ref={titleRef}
              id="nf-title"
              value={title}
              onChange={(e) => { setTitle(e.target.value); clear('title') }}
              placeholder="เช่น งดจ่ายน้ำชั่วคราว"
              aria-required="true"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={described('title', 'nf-title-count')}
            />
            <p id="nf-title-count" className={title.length > TITLE_MAX ? 'ad-count is-over' : 'db-muted ad-count'}>{title.length}/{TITLE_MAX}</p>
            {err('title')}
          </div>

          <fieldset className="rp-field">
            <legend>หมวด <span aria-hidden="true">*</span></legend>
            <div className="ad-chips">
              {NEWS_CATEGORIES.map((c) => (
                <label key={c} className="ad-chip">
                  <input
                    type="radio"
                    id={`nf-cat-${c}`}
                    name="nf-cat"
                    checked={category === c}
                    onChange={() => { setCategory(c); clear('category') }}
                    aria-describedby={described('category')}
                  />
                  {NEWS_CATEGORY_LABEL[c]}
                </label>
              ))}
            </div>
            {err('category')}
          </fieldset>

          <div className="rp-field">
            <label htmlFor="nf-body">เนื้อหา <span aria-hidden="true">*</span></label>
            <textarea
              id="nf-body"
              rows={6}
              maxLength={BODY_MAX}
              value={body}
              onChange={(e) => { setBody(e.target.value); clear('body') }}
              placeholder="รายละเอียดที่ลูกบ้านต้องรู้ เช่น วัน เวลา และสิ่งที่ต้องเตรียม"
              aria-required="true"
              aria-invalid={Boolean(errors.body)}
              aria-describedby={described('body', 'nf-body-count')}
            />
            <p id="nf-body-count" className="db-muted ad-count">{body.length.toLocaleString()}/{BODY_MAX.toLocaleString()}</p>
            {err('body')}
          </div>

          <fieldset className="rp-field">
            <legend>ส่งถึง <span aria-hidden="true">*</span></legend>
            <div className="ad-chips">
              {([['all', 'ทุกห้อง'], ['floors', 'เฉพาะชั้น'], ['rooms', 'เฉพาะห้อง']] as const).map(([k, label]) => (
                <label key={k} className="ad-chip">
                  <input type="radio" id={`nf-aud-${k}`} name="nf-aud" checked={audKind === k} onChange={() => { setAudKind(k); clear('audience') }} />
                  {label}
                </label>
              ))}
            </div>
            {audKind === 'floors' && (
              <div className="ad-floors" role="group" aria-label="เลือกชั้น">
                {FLOORS.map((f) => (
                  <button key={f} type="button" className="ad-floor" aria-pressed={floors.includes(f)} onClick={() => toggleFloor(f)}>
                    ชั้น {f}
                  </button>
                ))}
              </div>
            )}
            {audKind === 'rooms' && (
              <>
                <label htmlFor="nf-rooms" className="sr-only">เลขห้อง คั่นด้วยจุลภาค</label>
                <input
                  id="nf-rooms"
                  inputMode="numeric"
                  autoComplete="off"
                  value={roomsText}
                  onChange={(e) => { setRoomsText(e.target.value); clear('audience') }}
                  placeholder="เลขห้อง คั่นด้วยจุลภาค เช่น 412, 508"
                  aria-invalid={Boolean(errors.audience)}
                  aria-describedby={described('audience')}
                />
              </>
            )}
            <p className="ad-recipients" aria-live="polite"><Icon d={ICON.users} />จะส่งถึง {recipients} ห้อง</p>
            {err('audience')}
          </fieldset>

          <fieldset className="rp-field">
            <legend>ความสำคัญ</legend>
            <div className="ad-chips">
              <label className="ad-chip"><input type="radio" name="nf-urgent" checked={!urgent} onChange={() => setUrgent(false)} />ปกติ</label>
              <label className="ad-chip is-urgent"><input type="radio" name="nf-urgent" checked={urgent} onChange={() => setUrgent(true)} />ด่วน</label>
            </div>
            <p className="db-muted ad-hint">ประกาศด่วนขึ้นเป็นแถบเด่นด้านบนในหน้าแรกของลูกบ้าน</p>
          </fieldset>

          <div className="rp-field">
            <span className="ad-label">รูปภาพประกอบ <span className="db-muted">(ไม่บังคับ · jpg/png ไม่เกิน 5MB)</span></span>
            {image ? (
              <div className="ad-nimage">
                <img src={image} alt="รูปประกอบที่เลือก" />
                <button type="button" className="db-btn ad-pick-btn ad-btn-danger" onClick={() => setImage('')}>เอารูปออก</button>
              </div>
            ) : (
              <label className="ad-upload" htmlFor="nf-image">
                <Icon d={ICON.image} />เลือกรูป
                <input id="nf-image" type="file" accept="image/jpeg,image/png" className="sr-only" onChange={handleImage} aria-describedby={described('image')} />
              </label>
            )}
            {err('image')}
          </div>

          {editingPublished ? (
            <p className="ad-closed">เผยแพร่แล้วเมื่อ {formatDateTime(loaded!.publishAt)} น. แก้ไขแล้วจะถามก่อนว่าส่งแจ้งเตือนซ้ำหรือไม่</p>
          ) : (
            <fieldset className="rp-field">
              <legend>เวลาเผยแพร่</legend>
              <div className="ad-chips">
                <label className="ad-chip"><input type="radio" name="nf-when" checked={when === 'now'} onChange={() => { setWhen('now'); clear('publishAt') }} />ทันที</label>
                <label className="ad-chip"><input type="radio" name="nf-when" checked={when === 'schedule'} onChange={() => setWhen('schedule')} />ตั้งเวลา</label>
              </div>
              {when === 'schedule' && (
                <>
                  <label htmlFor="nf-when-at" className="sr-only">วันและเวลาเผยแพร่</label>
                  <input
                    id="nf-when-at"
                    type="datetime-local"
                    min={toLocalInput(new Date())}
                    value={publishAt}
                    onChange={(e) => { setPublishAt(e.target.value); clear('publishAt') }}
                    aria-invalid={Boolean(errors.publishAt)}
                    aria-describedby={described('publishAt')}
                  />
                </>
              )}
              {err('publishAt')}
            </fieldset>
          )}

          <div className="rp-field">
            <label className="ad-check">
              <input
                type="checkbox"
                id="nf-pinned"
                checked={pinned}
                onChange={(e) => { setPinned(e.target.checked); clear('pinned') }}
                aria-describedby={described('pinned')}
              />
              <Icon d={ICON.pin} />ปักหมุดไว้บนสุด <span className="db-muted">(ได้ไม่เกิน 3 ประกาศ)</span>
            </label>
            {err('pinned')}
          </div>

          {saveError && <p className="rp-error" role="alert">{saveError}</p>}

          <div className="ad-nform-actions">
            <Link to="/admin/news" className="db-btn">ยกเลิก</Link>
            {!editingPublished && (
              <button type="button" className="db-btn" onClick={handleDraft} disabled={saving}>บันทึกฉบับร่าง</button>
            )}
            <button type="submit" className="db-btn db-btn-primary" disabled={saving}>
              {saving ? 'กำลังบันทึก…' : editingPublished ? 'บันทึกการแก้ไข' : when === 'schedule' ? 'ตั้งเวลาเผยแพร่' : 'เผยแพร่'}
            </button>
          </div>
        </form>

        <aside className="ad-npreview-wrap" aria-label="ตัวอย่างที่ลูกบ้านเห็น">
          <h2>ตัวอย่างที่ลูกบ้านเห็น</h2>
          <article className={urgent ? 'db-card ad-npreview is-urgent' : 'db-card ad-npreview'}>
            <div className="ad-ncard-tags">
              {urgent && <span className="ad-ntag is-urgent">ด่วน</span>}
              {category && <span className={`ad-ntag is-${category}`}>{NEWS_CATEGORY_LABEL[category]}</span>}
              <span className="db-muted ad-npreview-date">{formatDate(previewDate)}</span>
            </div>
            <h3 className={title ? undefined : 'is-empty'}>{title || 'หัวข้อประกาศ'}</h3>
            {image && <img src={image} alt="" />}
            <p className={body ? 'ad-npreview-body' : 'ad-npreview-body is-empty'}>{body || 'เนื้อหาประกาศจะแสดงตรงนี้'}</p>
            <p className="db-muted ad-npreview-foot">จากนิติบุคคล · ส่งถึง {audienceLabel(audience)}</p>
          </article>
        </aside>
      </div>

      <dialog ref={resendRef} className="ad-dialog" aria-labelledby="nf-resend-title">
        <form method="dialog" onSubmit={(e) => e.preventDefault()}>
          <h2 id="nf-resend-title">ส่งแจ้งเตือนซ้ำไหม?</h2>
          <p>ลูกบ้าน {recipients} ห้องจะได้รับแจ้งเตือนว่าประกาศนี้มีการแก้ไข</p>
          <div className="ad-dialog-actions">
            <button type="button" className="db-btn" onClick={() => { resendRef.current?.close(); save('published', false) }}>ไม่ต้อง</button>
            <button type="button" className="db-btn db-btn-primary" onClick={() => { resendRef.current?.close(); save('published', true) }}>ส่งแจ้งเตือนอีกครั้ง</button>
          </div>
        </form>
      </dialog>
    </>
  )
}

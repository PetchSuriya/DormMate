import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  NEWS_CATEGORIES,
  NEWS_CATEGORY_LABEL,
  NEWS_STATUS_LABEL,
  audienceCount,
  audienceLabel,
  deleteNews,
  isComplete,
  listNews,
  publishDraft,
  setPinned,
  type News,
  type NewsCategory,
  type NewsStatus,
} from '../api/news.ts'
import { formatDate, formatDateTime } from '../api/format.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Admin.css'

type Filter = NewsStatus | 'all'
const FILTERS: Filter[] = ['all', 'published', 'scheduled', 'draft']

// แถบสำเร็จจากหน้าฟอร์ม ส่งมาทาง location.state
export type NewsNotice = { notice: string; id?: string }

function whenLabel(n: News) {
  if (n.status === 'published') return `เผยแพร่ ${formatDate(n.publishAt)}`
  if (n.status === 'scheduled') return `ตั้งเวลา ${formatDateTime(n.publishAt)} น.`
  return `บันทึกร่าง ${formatDate(n.editedAt || n.createdAt)}`
}

export default function AdminNewsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [items, setItems] = useState<News[] | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [category, setCategory] = useState<NewsCategory | ''>('')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<NewsNotice | null>((location.state as NewsNotice | null) ?? null)
  const [cardError, setCardError] = useState<{ id: string; text: string } | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [deleting, setDeleting] = useState<News | null>(null)

  const reload = () =>
    listNews()
      .then(setItems)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดประกาศไม่สำเร็จ'))

  useEffect(() => {
    reload()
    // ล้าง state ไม่ให้แถบสำเร็จกลับมาตอนรีเฟรช
    if (location.state) navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- โหลดครั้งเดียวตอนเข้าหน้า
  }, [])

  useEffect(() => {
    const d = dialogRef.current
    if (deleting && d && !d.open) d.showModal()
  }, [deleting])

  const q = search.trim().toLowerCase()
  const scoped = (items ?? []).filter((n) => (!category || n.category === category) && (!q || n.title.toLowerCase().includes(q)))
  const count = (f: Filter) => scoped.filter((n) => f === 'all' || n.status === f).length
  const shown = scoped.filter((n) => filter === 'all' || n.status === filter)

  async function run(n: News, action: () => Promise<unknown>, text: string) {
    setCardError(null)
    try {
      await action()
      await reload()
      setNotice({ notice: text, id: n.id })
    } catch (e) {
      setCardError({ id: n.id, text: e instanceof Error ? e.message : 'ทำรายการไม่สำเร็จ กรุณาลองใหม่' })
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    const n = deleting
    dialogRef.current?.close()
    await run(n, () => deleteNews(n.id), `ลบประกาศ "${n.title}" แล้ว`)
  }

  return (
    <>
      <header className="db-top">
        <div>
          <h1>ข่าวสาร</h1>
          <p className="db-muted">เขียนประกาศถึงลูกบ้าน ระบบจะแจ้งเตือนทันทีเมื่อเผยแพร่</p>
        </div>
        <Link to="/admin/news/new" className="db-btn db-btn-primary">+ เขียนประกาศใหม่</Link>
      </header>

      {notice && (
        <div className="ad-success" role="status">
          <Icon d={ICON.check} />
          <p>{notice.notice}</p>
          <button type="button" className="ad-success-close" aria-label="ปิดข้อความ" onClick={() => setNotice(null)}>×</button>
        </div>
      )}

      <div className="ad-plist-bar">
        <div className="rp-tabs" role="group" aria-label="กรองตามสถานะ">
          {FILTERS.map((f) => (
            <button key={f} type="button" className="rp-tab" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === 'all' ? 'ทั้งหมด' : NEWS_STATUS_LABEL[f]} {items && count(f)}
            </button>
          ))}
        </div>
        <div className="ad-nfilters">
          <label htmlFor="nw-cat" className="sr-only">หมวด</label>
          <select id="nw-cat" className="ad-select" value={category} onChange={(e) => setCategory(e.target.value as NewsCategory | '')}>
            <option value="">ทุกหมวด</option>
            {NEWS_CATEGORIES.map((c) => <option key={c} value={c}>{NEWS_CATEGORY_LABEL[c]}</option>)}
          </select>
          <div className="ad-search">
            <label htmlFor="nw-search" className="sr-only">ค้นหาจากหัวข้อ</label>
            <input id="nw-search" type="search" placeholder="ค้นหาหัวข้อ" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
      </div>

      {error ? (
        <p role="alert">{error}</p>
      ) : !items ? (
        <p>กำลังโหลด…</p>
      ) : shown.length === 0 ? (
        <div className="db-card ad-nempty">
          <p>{q || category || filter !== 'all' ? 'ไม่พบประกาศที่ตรงกับตัวกรอง' : 'ยังไม่มีประกาศ'}</p>
          <Link to="/admin/news/new" className="db-btn db-btn-primary">เขียนประกาศใหม่</Link>
        </div>
      ) : (
        <ul className="ad-nlist">
          {shown.map((n) => {
            const total = audienceCount(n.audience)
            const cls = ['db-card', 'ad-ncard', n.urgent && 'is-urgent', n.id === notice?.id && 'is-new'].filter(Boolean).join(' ')
            return (
              <li key={n.id} className={cls}>
                <div className="ad-ncard-tags">
                  {n.pinned && <span className="ad-pin" title="ปักหมุด"><Icon d={ICON.pin} /><span className="sr-only">ปักหมุด</span></span>}
                  {n.urgent && <span className="ad-ntag is-urgent">ด่วน</span>}
                  {n.category && <span className={`ad-ntag is-${n.category}`}>{NEWS_CATEGORY_LABEL[n.category]}</span>}
                  <span className={`ad-nstatus is-${n.status}`}>{NEWS_STATUS_LABEL[n.status]}</span>
                  <span className="ad-ncard-no db-muted">{n.no}</span>
                </div>
                <h2 className="ad-ncard-title">{n.title}</h2>
                {n.body && <p className="ad-ncard-body">{n.body}</p>}
                <p className="ad-ncard-meta">
                  <span><Icon d={ICON.users} />ส่งถึง: {audienceLabel(n.audience)}</span>
                  <span><Icon d={ICON.clock} />{whenLabel(n)}</span>
                  {n.editedAt && <span>แก้ไขเมื่อ {formatDateTime(n.editedAt)} น.</span>}
                  {n.image && <span><Icon d={ICON.image} />มีรูปประกอบ</span>}
                </p>
                {n.status === 'published' && (
                  <div className="ad-read">
                    <span className="ad-meter" aria-hidden="true">
                      <span style={{ width: `${Math.min(100, (n.readRooms / total) * 100)}%` }} />
                    </span>
                    <span>อ่านแล้ว {n.readRooms} จาก {total} ห้อง</span>
                  </div>
                )}
                <div className="ad-ncard-actions">
                  {n.status === 'draft' && (
                    isComplete(n) ? (
                      <button type="button" className="db-btn db-btn-primary ad-pick-btn" onClick={() => run(n, () => publishDraft(n.id), `เผยแพร่ "${n.title}" แล้ว · ระบบแจ้งเตือนลูกบ้าน ${total} ห้องแล้ว`)}>
                        เผยแพร่
                      </button>
                    ) : (
                      // ร่างยังไม่ครบ: ไปกรอกต่อในฟอร์ม ฟอร์มจะบอกว่าขาดช่องไหน
                      <Link to={`/admin/news/${n.id}/edit`} className="db-btn db-btn-primary ad-pick-btn">กรอกต่อเพื่อเผยแพร่</Link>
                    )
                  )}
                  {n.status === 'published' && (
                    <button
                      type="button"
                      className="db-btn ad-pick-btn"
                      aria-pressed={n.pinned}
                      onClick={() => run(n, () => setPinned(n.id, !n.pinned), `${n.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'} "${n.title}" แล้ว`)}
                    >
                      <Icon d={ICON.pin} />{n.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}
                    </button>
                  )}
                  <Link to={`/admin/news/${n.id}/edit`} className="db-btn ad-pick-btn">แก้ไข<span className="sr-only"> {n.title}</span></Link>
                  <button type="button" className="db-btn ad-pick-btn ad-btn-danger" onClick={() => setDeleting(n)}>
                    ลบ<span className="sr-only"> {n.title}</span>
                  </button>
                </div>
                {cardError?.id === n.id && <p className="rp-error" role="alert">{cardError.text}</p>}
              </li>
            )
          })}
        </ul>
      )}

      <dialog ref={dialogRef} className="ad-dialog" aria-labelledby="nw-del-title" onClose={() => setDeleting(null)}>
        {deleting && (
          <form method="dialog" onSubmit={(e) => { e.preventDefault(); confirmDelete() }}>
            <h2 id="nw-del-title">ลบประกาศ "{deleting.title}"?</h2>
            <p>ลูกบ้านจะไม่เห็นประกาศนี้อีก ย้อนกลับไม่ได้</p>
            <div className="ad-dialog-actions">
              <button type="button" className="db-btn" onClick={() => dialogRef.current?.close()}>ยกเลิก</button>
              <button type="submit" className="db-btn ad-btn-danger-solid">ลบประกาศ</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  )
}

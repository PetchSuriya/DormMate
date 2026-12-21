import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { formatDate } from '../api/format.ts'
import { NEWS_CATEGORIES, NEWS_CATEGORY_LABEL, listResidentNews, unreadNewsIds, type News, type NewsCategory } from '../api/news.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './DashboardPage.css'
import './News.css'

// ข่าวสารของลูกบ้าน: ปักหมุดอยู่บน ที่เหลือใหม่ไปเก่า (หน้าแรกเอาข่าวด่วนขึ้นก่อน แต่ที่นี่ข่าวด่วนเก่าไม่ควรค้างอยู่บนสุด)
export default function NewsPage() {
  const { user } = useOutletContext<ResidentContext>()
  const [news, setNews] = useState<News[] | null>(null)
  const [unread, setUnread] = useState<string[]>([])
  const [error, setError] = useState('')
  const [category, setCategory] = useState<NewsCategory | ''>('')

  useEffect(() => {
    listResidentNews(user.roomNo)
      .then((list) => {
        setNews(list.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishAt.localeCompare(a.publishAt)))
        setUnread(unreadNewsIds(user))
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข่าวไม่สำเร็จ'))
  }, [user])

  const inCategory = (c: NewsCategory | '') => (news ?? []).filter((n) => !c || n.category === c)
  const shown = inCategory(category)

  return (
    <>
      <header className="db-top">
        <div>
          <h1>ข่าวสาร</h1>
          <p className="db-muted">{unread.length > 0 ? `ยังไม่อ่าน ${unread.length} เรื่อง` : 'ประกาศจากนิติบุคคลถึงห้องของคุณ'}</p>
        </div>
      </header>

      <div className="rp-tabs" role="group" aria-label="กรองตามหมวด">
        {(['', ...NEWS_CATEGORIES] as const).map((c) => (
          <button key={c} type="button" className="rp-tab" aria-pressed={category === c} onClick={() => setCategory(c)}>
            {c ? NEWS_CATEGORY_LABEL[c] : 'ทั้งหมด'} {news && inCategory(c).length}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert">{error}</p>
      ) : !news ? (
        <p>กำลังโหลด…</p>
      ) : shown.length === 0 ? (
        <div className="db-card rp-empty">
          <h2>{category ? `ยังไม่มีข่าวหมวด${NEWS_CATEGORY_LABEL[category]}` : 'ยังไม่มีประกาศ'}</h2>
          <p className="db-muted">เมื่อนิติบุคคลประกาศข่าว จะแสดงที่นี่และแจ้งเตือนที่กระดิ่ง</p>
          {category && <button type="button" className="db-btn nw-all" onClick={() => setCategory('')}>ดูข่าวทั้งหมด</button>}
        </div>
      ) : (
        <ul className="db-card nw-list">
          {shown.map((n) => {
            const isNew = unread.includes(n.id)
            return (
              <li key={n.id}>
                <Link to={`/news/${n.id}`} className={isNew ? 'nw-row is-unread' : 'nw-row'}>
                  <span className="nw-body">
                    <span className="nw-meta">
                      {n.pinned && <span className="nw-pin"><Icon d={ICON.pin} />ปักหมุด</span>}
                      {n.urgent && <span className="db-tag nw-urgent">ด่วน</span>}
                      {n.category && <span className={`db-tag is-${n.category}`}>{NEWS_CATEGORY_LABEL[n.category]}</span>}
                      <time dateTime={n.publishAt} className="db-muted">{formatDate(n.publishAt)}</time>
                    </span>
                    <strong className="nw-title">{isNew && <span className="nw-dot"><span className="sr-only">ยังไม่อ่าน: </span></span>}{n.title}</strong>
                    <span className="nw-excerpt">{n.body}</span>
                  </span>
                  {n.image && <img className="nw-thumb" src={n.image} alt="" loading="lazy" />}
                  <Icon d={ICON.next} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

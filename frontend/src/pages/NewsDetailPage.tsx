import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { formatDateTime } from '../api/format.ts'
import { NEWS_CATEGORY_LABEL, audienceLabel, readNews, type News } from '../api/news.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './DashboardPage.css'
import './News.css'

export default function NewsDetailPage() {
  const { user } = useOutletContext<ResidentContext>()
  const { id = '' } = useParams()
  // เก็บ id คู่กับผลลัพธ์: กดแจ้งเตือนข่าวอื่นขณะเปิดหน้านี้อยู่ จะไม่เห็นข่าวเดิมค้าง
  const [result, setResult] = useState<{ id: string; news?: News; error?: string } | null>(null)

  useEffect(() => {
    let stale = false
    readNews(user, id)
      .then((news) => !stale && setResult({ id, news }))
      .catch((e: unknown) => !stale && setResult({ id, error: e instanceof Error ? e.message : 'โหลดประกาศไม่สำเร็จ' }))
    window.scrollTo(0, 0)
    return () => {
      stale = true
    }
  }, [user, id])

  const back = <Link to="/news" className="rp-back nw-back"><Icon d={ICON.back} />ข่าวทั้งหมด</Link>
  if (result?.id !== id) return <p>กำลังโหลด…</p>
  const n = result.news
  if (!n) return <>{back}<p role="alert">{result.error}</p></>

  return (
    <>
      {back}
      <article className="db-card nw-article">
        <header>
          <p className="nw-meta">
            {n.urgent && <span className="db-tag nw-urgent">ด่วน</span>}
            {n.category && <span className={`db-tag is-${n.category}`}>{NEWS_CATEGORY_LABEL[n.category]}</span>}
          </p>
          <h1>{n.title}</h1>
          <p className="db-muted">
            ประกาศเมื่อ <time dateTime={n.publishAt}>{formatDateTime(n.publishAt)} น.</time>
            {n.editedAt && <> (แก้ไข {formatDateTime(n.editedAt)} น.)</>}
          </p>
        </header>
        {n.image && <img className="nw-image" src={n.image} alt="รูปประกอบประกาศ" />}
        <p className="nw-text">{n.body}</p>
        <p className="db-muted nw-to"><Icon d={ICON.users} />ส่งถึง{audienceLabel(n.audience)}</p>
      </article>
    </>
  )
}

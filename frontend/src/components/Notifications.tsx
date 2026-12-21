import { useEffect, useReducer, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { timeAgo } from '../api/format.ts'
import { listNotes, markRead } from '../api/notify.ts'
import type { User } from '../api/types.ts'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'
import './Notifications.css'

const NOTE_ICON = { parcel: 'parcel', repair: 'repair', booking: 'calendar', bill: 'bill', news: 'megaphone', room: 'room' } as const

// กระดิ่งใน sidebar: กดแล้วเปิดแผงการแจ้งเตือน ปิดด้วยการกดข้างนอกหรือ Esc
export default function Notifications({ user }: { user: User }) {
  const [open, setOpen] = useState(false)
  const [, refresh] = useReducer((n: number) => n + 1, 0) // วาดใหม่หลังทำเครื่องหมายว่าอ่านแล้ว
  const wrapRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const notes = listNotes(user)
  function read(ids: string[]) {
    markRead(user, ids)
    refresh()
  }
  const unread = notes.filter((n) => n.unread).length

  return (
    <div className="nt" ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        className="nt-bell"
        aria-expanded={open}
        aria-controls="nt-panel"
        aria-label={unread > 0 ? `การแจ้งเตือน ยังไม่อ่าน ${unread} รายการ` : 'การแจ้งเตือน'}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon d={ICON.bell} />
        {unread > 0 && <span className="nt-count" aria-hidden="true">{unread}</span>}
      </button>

      {open && (
        <section id="nt-panel" className="nt-panel" aria-label="การแจ้งเตือน">
          <div className="nt-head">
            <h2>การแจ้งเตือน</h2>
            {unread > 0 && (
              <button type="button" className="nt-readall" onClick={() => read(notes.map((n) => n.id))}>อ่านทั้งหมดแล้ว</button>
            )}
          </div>
          {notes.length === 0 && <p className="db-muted">ยังไม่มีการแจ้งเตือน</p>}
          <ul className="nt-list">
            {notes.map((n) => (
              <li key={n.id}>
                <Link
                  to={n.link}
                  className={`nt-note is-${n.kind}${n.unread ? ' is-unread' : ''}`}
                  onClick={() => {
                    read([n.id])
                    setOpen(false)
                  }}
                >
                  <span className="nt-icon"><Icon d={ICON[NOTE_ICON[n.kind]]} /></span>
                  <span className="nt-body">
                    <span className="nt-text">{n.unread && <span className="sr-only">ยังไม่อ่าน: </span>}{n.text}</span>
                    <span className="nt-when">{timeAgo(n.at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PLACEHOLDER } from '../api/placeholder.ts'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'
import './Notifications.css'

const NOTE_ICON = { parcel: 'parcel', repair: 'repair', booking: 'calendar' } as const

// กระดิ่งใน sidebar: กดแล้วเปิดแผงการแจ้งเตือน ปิดด้วยการกดข้างนอกหรือ Esc
export default function Notifications() {
  const [open, setOpen] = useState(false)
  // shortcut: อ่านแล้วเก็บแค่ใน state (อยู่ใน layout จึงจำข้ามหน้าได้ แต่รีเฟรชแล้วหาย) รอ backend มี endpoint
  const [readIds, setReadIds] = useState<string[]>([])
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

  const notes = PLACEHOLDER.notifications.map((n) => ({ ...n, unread: n.unread && !readIds.includes(n.id) }))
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
              <button type="button" className="nt-readall" onClick={() => setReadIds(notes.map((n) => n.id))}>อ่านทั้งหมดแล้ว</button>
            )}
          </div>
          <ul className="nt-list">
            {notes.map((n) => (
              <li key={n.id}>
                <Link
                  to={n.to}
                  className={`nt-note is-${n.kind}${n.unread ? ' is-unread' : ''}`}
                  onClick={() => {
                    setReadIds((ids) => [...ids, n.id])
                    setOpen(false)
                  }}
                >
                  <span className="nt-icon"><Icon d={ICON[NOTE_ICON[n.kind]]} /></span>
                  <span className="nt-body">
                    <span className="nt-text">{n.unread && <span className="sr-only">ยังไม่อ่าน: </span>}{n.text}</span>
                    <span className="nt-when">{n.when}</span>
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

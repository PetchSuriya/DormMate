import { useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getMe, getToken, logout } from '../api/api.ts'
import { waitingCount } from '../api/parcel.ts'
import type { User } from '../api/types.ts'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'
import Notifications from './Notifications.tsx'
import './ResidentLayout.css'

const MENU = [
  { to: '/dashboard', label: 'หน้าแรก', icon: ICON.home },
  { to: '/room', label: 'ข้อมูลห้อง', icon: ICON.room },
  { to: '/bills', label: 'บิลของฉัน', icon: ICON.bill },
  { to: '/repairs', label: 'แจ้งซ่อม', icon: ICON.repair },
  { to: '/bookings', label: 'จองพื้นที่ส่วนกลาง', icon: ICON.calendar },
  { to: '/parcels', label: 'ติดตามพัสดุ', icon: ICON.parcel, badge: true },
  { to: '/news', label: 'ข่าวสาร', icon: ICON.megaphone },
  { to: '/profile', label: 'โปรไฟล์', icon: ICON.user },
]

// สิ่งที่หน้าลูกได้ผ่าน useOutletContext<ResidentContext>() — setUser ใช้ตอนแก้โปรไฟล์ ให้ sidebar เปลี่ยนตาม
export type ResidentContext = { user: User; setUser: (u: User) => void }

export const ROLE_LABEL = { owner: 'เจ้าของห้อง', tenant: 'ผู้เช่า', admin: 'นิติบุคคล' } as const

const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches

// โครงร่วมของหน้าลูกบ้าน: เช็ก login, โหลด user, sidebar
export default function ResidentLayout() {
  const navigate = useNavigate()
  useLocation() // render ใหม่ทุกครั้งที่เปลี่ยนหน้า ให้ตัวเลขพัสดุรอรับและกระดิ่งใน sidebar ตรงล่าสุด
  const [user, setUser] = useState<User | null>(null)
  const [error, setError] = useState('')
  // คอมเปิดไว้ก่อน มือถือปิดไว้ก่อน
  const [menuOpen, setMenuOpen] = useState(isDesktop)
  const hasToken = Boolean(getToken())

  useEffect(() => {
    if (!hasToken) return
    getMe()
      .then((me) => {
        if (me.role === 'admin') return navigate('/admin', { replace: true })
        setUser(me)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ'))
  }, [hasToken, navigate])

  if (!hasToken) return <Navigate to="/login" replace />
  if (error) return <p className="db-state" role="alert">{error}</p>
  if (!user) return <p className="db-state">กำลังโหลด…</p>

  const waiting = waitingCount(user)

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <div className={menuOpen ? 'db' : 'db is-collapsed'}>
      <aside className="db-side">
        <div className="db-side-top">
          <button
            type="button"
            className="db-toggle"
            aria-expanded={menuOpen}
            aria-controls="db-nav"
            aria-label={menuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Icon d={ICON.list} />
          </button>
          <img className="db-brand" src="/logo-light.png" alt="DormMate" width="152" height="32" />
          <Notifications user={user} />
        </div>
        <nav id="db-nav" aria-label="เมนูหลัก">
          <ul className="db-menu">
            {MENU.map((m) => (
              <li key={m.to}>
                {/* มือถือ: กดเมนูแล้วพับเมนูเก็บ */}
                <NavLink to={m.to} title={m.label} onClick={() => !isDesktop() && setMenuOpen(false)}>
                  <Icon d={m.icon} />
                  <span className="db-label">{m.label}</span>
                  {m.badge && waiting > 0 ? <span className="db-badge" aria-label={`${waiting} ชิ้นรอรับ`}>{waiting}</span> : null}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="db-me">
          <p className="db-me-name">{user.name}</p>
          <p className="db-muted">ห้อง {user.roomNo} · {ROLE_LABEL[user.role]}</p>
          <button type="button" className="db-logout" title="ออกจากระบบ" onClick={handleLogout}>
            <Icon d={ICON.logout} />
            <span className="db-label">ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      <main className="db-main">
        <Outlet context={{ user, setUser } satisfies ResidentContext} />
      </main>
    </div>
  )
}

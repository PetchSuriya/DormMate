import { useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getMe, getToken, listRepairs, logout } from '../api/api.ts'
import { checkingBillCount } from '../api/bill.ts'
import { pendingBookingCount } from '../api/booking.ts'
import { pendingSignupCount } from '../api/residents.ts'
import type { User } from '../api/types.ts'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'
import './ResidentLayout.css'
import './AdminLayout.css'

type Badge = 'repairs' | 'bills' | 'bookings' | 'residents'
const MENU: { to: string; label: string; icon: string; badge?: Badge; end?: boolean }[] = [
  { to: '/admin', label: 'ภาพรวม', icon: ICON.grid, end: true },
  { to: '/admin/repairs', label: 'คำร้องแจ้งซ่อม', icon: ICON.repair, badge: 'repairs' },
  { to: '/admin/bills', label: 'บิลค่าน้ำค่าไฟ', icon: ICON.bill, badge: 'bills' },
  { to: '/admin/parcels', label: 'พัสดุ', icon: ICON.parcel },
  { to: '/admin/bookings', label: 'การจองพื้นที่', icon: ICON.calendar, badge: 'bookings' },
  { to: '/admin/news', label: 'ข่าวสาร', icon: ICON.megaphone },
  { to: '/admin/residents', label: 'ลูกบ้าน', icon: ICON.users, badge: 'residents' },
]
const BADGE_LABEL: Record<Badge, string> = { repairs: 'คำร้องรอดำเนินการ', bills: 'สลิปรอตรวจ', bookings: 'การจองรออนุมัติ', residents: 'สมัครสมาชิกรออนุมัติ' }

// refreshCounts: หน้าที่เปลี่ยนสถานะงานเรียกเพื่อให้ตัวเลขในเมนูตรงทันที โดยไม่ต้องเปลี่ยนหน้า
export type AdminContext = { user: User; refreshCounts: () => void }

const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches

// โครงหน้านิติบุคคล: ใช้ sidebar ชุดเดียวกับลูกบ้าน แต่พื้นเขียวเข้ม ให้รู้ทันทีว่าอยู่ฝั่งแอดมิน
export default function AdminLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [user, setUser] = useState<User | null>(null)
  const [error, setError] = useState('')
  const [menuOpen, setMenuOpen] = useState(isDesktop)
  const [pendingRepairs, setPendingRepairs] = useState(0)
  const [tick, setTick] = useState(0)
  const hasToken = Boolean(getToken())

  useEffect(() => {
    if (!hasToken) return
    getMe()
      .then((me) => {
        if (me.role !== 'admin') return navigate('/dashboard', { replace: true })
        setUser(me)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ'))
  }, [hasToken, navigate])

  // นับใหม่ทุกครั้งที่เปลี่ยนหน้า ตัวเลขในเมนูจะตรงหลังจัดการคำร้อง
  useEffect(() => {
    if (!user) return
    listRepairs({ status: 'pending', limit: 1 })
      .then((res) => setPendingRepairs(res.pagination.total))
      .catch(() => setPendingRepairs(0))
  }, [user, pathname, tick])

  if (!hasToken) return <Navigate to="/login" replace />
  if (error) return <p className="db-state" role="alert">{error}</p>
  if (!user) return <p className="db-state">กำลังโหลด…</p>

  const counts: Record<Badge, number> = { repairs: pendingRepairs, bills: checkingBillCount(), bookings: pendingBookingCount(), residents: pendingSignupCount() }

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <div className={menuOpen ? 'db is-admin' : 'db is-admin is-collapsed'}>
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
        </div>
        <p className="ad-side-tag">นิติบุคคล</p>
        <nav id="db-nav" aria-label="เมนูนิติบุคคล">
          <ul className="db-menu">
            {MENU.map((m) => {
              const n = m.badge ? counts[m.badge] : 0
              return (
                <li key={m.to}>
                  <NavLink to={m.to} end={m.end} title={m.label} onClick={() => !isDesktop() && setMenuOpen(false)}>
                    <Icon d={m.icon} />
                    <span className="db-label">{m.label}</span>
                    {m.badge && n > 0 ? <span className="db-badge" aria-label={`${BADGE_LABEL[m.badge]} ${n}`}>{n}</span> : null}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="db-me">
          <p className="db-me-name">{user.name}</p>
          <p className="db-muted">เจ้าหน้าที่นิติบุคคล</p>
          <button type="button" className="db-logout" title="ออกจากระบบ" onClick={handleLogout}>
            <Icon d={ICON.logout} />
            <span className="db-label">ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      <main className="db-main">
        <Outlet context={{ user, refreshCounts: () => setTick((t) => t + 1) } satisfies AdminContext} />
      </main>
    </div>
  )
}

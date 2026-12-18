import { BrowserRouter, Navigate, Route, Routes, useNavigate, useOutletContext } from 'react-router-dom'
import type { ResidentContext } from './components/ResidentLayout.tsx'
import LandingPage from './pages/LandingPage.tsx'
import LoginPage from './pages/LoginPage.tsx'
import DashboardPage from './pages/DashboardPage.tsx'
import RepairsPage from './pages/RepairsPage.tsx'
import NewRepairPage from './pages/NewRepairPage.tsx'
import RepairDetailPage from './pages/RepairDetailPage.tsx'
import ResidentLayout from './components/ResidentLayout.tsx'
import OwnerRoomPage from './pages/OwnerRoomPage.tsx'
import EditRoomPage from './pages/EditRoomPage.tsx'
import TenantInfoPage from './pages/TenantInfoPage.tsx'
import TenantRoomPage from './pages/TenantRoomPage.tsx'
import BookingsPage from './pages/BookingsPage.tsx'
import NewBookingPage from './pages/NewBookingPage.tsx'
import BookingDetailPage from './pages/BookingDetailPage.tsx'
import ProfilePage from './pages/ProfilePage.tsx'
import { logout } from './api/api.ts'

// หน้าชั่วคราวจนกว่าจะทำหน้าจริง
function ComingSoon({ title }: { title: string }) {
  const navigate = useNavigate()
  return (
    <main style={{ padding: 24 }}>
      <h1>{title}</h1>
      <p>หน้านี้ยังไม่ได้ทำ</p>
      <button
        type="button"
        onClick={() => {
          logout()
          navigate('/')
        }}
      >
        ออกจากระบบ
      </button>
    </main>
  )
}

// หน้าลูกบ้านที่ยังไม่ทำ (อยู่ใน sidebar แล้ว)
function NotYet({ title }: { title: string }) {
  return (
    <>
      <h1>{title}</h1>
      <p className="db-muted">หน้านี้ยังไม่ได้ทำ</p>
    </>
  )
}

// เมนู "ข้อมูลห้อง" ใช้ path เดียว แต่แสดงหน้าตามบทบาท
function RoomRoute() {
  const { user } = useOutletContext<ResidentContext>()
  return user.role === 'owner' ? <OwnerRoomPage /> : <TenantRoomPage />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ResidentLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/repairs" element={<RepairsPage />} />
          <Route path="/repairs/new" element={<NewRepairPage />} />
          <Route path="/repairs/:id" element={<RepairDetailPage />} />
          <Route path="/room" element={<RoomRoute />} />
          <Route path="/room/edit" element={<EditRoomPage />} />
          <Route path="/room/tenant" element={<TenantInfoPage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/bookings/new" element={<NewBookingPage />} />
          <Route path="/bookings/:id" element={<BookingDetailPage />} />
          <Route path="/parcels" element={<NotYet title="ติดตามพัสดุ" />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="/admin" element={<ComingSoon title="หน้าหลักนิติบุคคล" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

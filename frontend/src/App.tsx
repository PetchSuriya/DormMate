import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import LandingPage from './pages/LandingPage.tsx'
import LoginPage from './pages/LoginPage.tsx'
import DashboardPage from './pages/DashboardPage.tsx'
import RepairsPage from './pages/RepairsPage.tsx'
import NewRepairPage from './pages/NewRepairPage.tsx'
import RepairDetailPage from './pages/RepairDetailPage.tsx'
import ResidentLayout from './components/ResidentLayout.tsx'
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
          <Route path="/room" element={<NotYet title="ข้อมูลห้อง" />} />
          <Route path="/bookings" element={<NotYet title="จองพื้นที่ส่วนกลาง" />} />
          <Route path="/parcels" element={<NotYet title="ติดตามพัสดุ" />} />
          <Route path="/profile" element={<NotYet title="โปรไฟล์" />} />
        </Route>
        <Route path="/admin" element={<ComingSoon title="หน้าหลักนิติบุคคล" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

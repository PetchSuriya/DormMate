import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import LandingPage from './pages/LandingPage.tsx'
import LoginPage from './pages/LoginPage.tsx'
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

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<ComingSoon title="หน้าหลัก" />} />
        <Route path="/admin" element={<ComingSoon title="หน้าหลักนิติบุคคล" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

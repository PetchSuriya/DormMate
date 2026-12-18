import { BrowserRouter, Navigate, Route, Routes, useOutletContext } from 'react-router-dom'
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
import ParcelsPage from './pages/ParcelsPage.tsx'
import ParcelDetailPage from './pages/ParcelDetailPage.tsx'
import AdminLayout from './components/AdminLayout.tsx'
import AdminDashboardPage from './pages/AdminDashboardPage.tsx'
import AdminPlaceholderPage from './pages/AdminPlaceholderPage.tsx'
import AdminRepairsPage from './pages/AdminRepairsPage.tsx'
import AdminParcelsPage from './pages/AdminParcelsPage.tsx'
import AdminBookingsPage from './pages/AdminBookingsPage.tsx'
import AdminNewsPage from './pages/AdminNewsPage.tsx'
import AdminNewsFormPage from './pages/AdminNewsFormPage.tsx'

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
          <Route path="/parcels" element={<ParcelsPage />} />
          <Route path="/parcels/:id" element={<ParcelDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          {/* :id? เส้นทางเดียว เลือกแถวใหม่แล้วหน้าไม่ถูกสร้างใหม่ แท็บที่กรองไว้ยังอยู่ */}
          <Route path="repairs/:id?" element={<AdminRepairsPage />} />
          <Route path="parcels" element={<AdminParcelsPage />} />
          <Route path="parcels/new" element={<AdminParcelsPage />} />
          <Route path="bookings/:id?" element={<AdminBookingsPage />} />
          <Route path="news" element={<AdminNewsPage />} />
          <Route path="news/new" element={<AdminNewsFormPage key="new" />} />
          <Route path="news/:id/edit" element={<AdminNewsFormPage key="edit" />} />
          <Route path="residents" element={<AdminPlaceholderPage title="ลูกบ้าน" />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

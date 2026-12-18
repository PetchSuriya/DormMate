import { Link } from 'react-router-dom'

// หน้าฝั่งนิติบุคคลที่ยังไม่ได้ทำ — อยู่ใน AdminLayout เมนูกดได้ครบ
export default function AdminPlaceholderPage({ title }: { title: string }) {
  return (
    <>
      <header className="db-top">
        <h1>{title}</h1>
      </header>
      <section className="db-card">
        <p>หน้านี้กำลังพัฒนา</p>
        <Link to="/admin">กลับหน้าภาพรวม</Link>
      </section>
    </>
  )
}

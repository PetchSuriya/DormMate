import type { ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'

// อักษรย่อจากชื่อ-นามสกุล ข้ามสระหน้า (เ แ โ ใ ไ) ให้ได้พยัญชนะตัวแรก: "มานี มีนา" → "มม", "เมษา ใจดี" → "มจ"
function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.match(/[ก-ฮA-Za-z0-9]/)?.[0] ?? '')
    .join('')
    .toUpperCase()
}

// การ์ดคน (ผู้เช่า/เจ้าของห้อง): วงกลมอักษรย่อ ชื่อ และปุ่มโทร
export default function PersonCard({ title, name, phone, role, children }: { title: string; name: string; phone: string; role: string; children?: ReactNode }) {
  return (
    <section className="db-card rm-person">
      <h2>{title}</h2>
      <div className="rm-who">
        <span className="rm-avatar" aria-hidden="true">{initials(name)}</span>
        <div>
          <p className="rm-who-name">{name}</p>
          <p className="db-muted">{role}</p>
        </div>
      </div>
      <div className="rm-person-actions">
        <a href={`tel:${phone}`} className="db-btn rm-call" aria-label={`โทรหา${title} ${phone}`}>
          <Icon d={ICON.phone} />
          {phone}
        </a>
        {children}
      </div>
    </section>
  )
}

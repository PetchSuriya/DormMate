import { useRef, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { CATEGORIES, CATEGORY_LABEL, STATUS_LABEL, type Category } from '../api/types.ts'
import './LandingPage.css'

// เส้นไอคอนขนาด 24x24 วาดด้วย stroke เดียวกันทั้งหมด
const ICON = {
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  cancel: 'M9 9l6 6M15 9l-6 6M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  note: 'M4 5h16v11H8l-4 4zM8 9h8M8 12h5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-4 5-5 8-5s6.5 1 8 5',
  chart: 'M5 20v-9M12 20V5M19 20v-6M3 20h18',
  electrical: 'M13 2 5 14h6l-1 8 8-12h-6z',
  plumbing: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  air_conditioner: 'M3 6h18v8H3zM6 11h12M7 18l-1 2M12 18v2M17 18l1 2',
  furniture: 'M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 11h18v5H3zM5 16v3M19 16v3',
  internet: 'M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
  other: 'M6 12h.01M12 12h.01M18 12h.01',
} satisfies Record<string, string>

function Icon({ name }: { name: keyof typeof ICON }) {
  return (
    <svg className="lp-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON[name]} />
    </svg>
  )
}

const FEATURES: { icon: keyof typeof ICON; title: string; body: string }[] = [
  { icon: 'wrench', title: 'แจ้งซ่อมออนไลน์', body: 'บอกปัญหาในห้องได้ทุกเวลา ไม่ต้องเดินไปที่สำนักงาน' },
  { icon: 'clock', title: 'ติดตามสถานะ', body: 'รู้ว่าคำร้องรอคิว กำลังดำเนินการ หรือเสร็จแล้ว' },
  { icon: 'cancel', title: 'ยกเลิกได้เอง', body: 'เปลี่ยนใจได้ ตราบที่นิติบุคคลยังไม่รับเรื่อง' },
  { icon: 'note', title: 'หมายเหตุจากนิติ', body: 'นิติบุคคลแจ้งรายละเอียดกลับมาในคำร้องเดียวกัน' },
  { icon: 'user', title: 'ข้อมูลติดต่อ', body: 'แก้เบอร์โทรของคุณ ให้ช่างติดต่อได้ถูกคน' },
  { icon: 'chart', title: 'ภาพรวมทั้งอาคาร', body: 'นิติบุคคลเห็นคำร้องทุกห้อง แยกตามสถานะ' },
]

// TODO: ใส่ตัวเลขจริงเมื่อมีข้อมูล
const STATS = [
  { value: '—', label: 'คำร้องที่แจ้งเข้ามา' },
  { value: '—', label: 'ซ่อมเสร็จแล้ว' },
  { value: '—', label: 'ห้องที่ใช้งาน' },
  { value: '—', label: 'เวลารับเรื่องเฉลี่ย' },
]

const ROLES = [
  { title: 'เจ้าของห้อง', body: 'แจ้งซ่อมห้องของตัวเอง และดูประวัติการซ่อมทั้งหมด' },
  { title: 'ผู้เช่า', body: 'แจ้งปัญหาที่เจอระหว่างเช่าอยู่ โดยไม่ต้องผ่านเจ้าของห้อง' },
  { title: 'นิติบุคคล', body: 'รับเรื่อง อัปเดตสถานะ และแจ้งหมายเหตุกลับไปยังห้อง' },
]

const STEPS = [
  { title: 'เข้าสู่ระบบ', body: 'ใช้บัญชีที่ได้รับจากนิติบุคคล' },
  { title: 'แจ้งซ่อม', body: `เลือกหมวดและเล่าปัญหา คำร้องจะขึ้นว่า “${STATUS_LABEL.pending}”` },
  { title: 'นิติรับเรื่อง', body: `ช่างเข้าดำเนินการ สถานะเปลี่ยนเป็น “${STATUS_LABEL.in_progress}”` },
  { title: 'ซ่อมเสร็จ', body: `นิติปิดงาน สถานะเป็น “${STATUS_LABEL.done}”` },
]

// ลากด้วยเมาส์เพื่อเลื่อนแถวการ์ด (นิ้วบนมือถือเลื่อนได้เองอยู่แล้ว)
function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)

  const end = () => {
    drag.current = null
    ref.current?.classList.remove('is-dragging')
  }

  return {
    ref,
    onPointerDown: (e: PointerEvent<T>) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !ref.current) return
      drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false }
    },
    onPointerMove: (e: PointerEvent<T>) => {
      const d = drag.current
      const el = ref.current
      if (!d || !el) return
      const dx = e.clientX - d.x
      // ขยับเกิน 4px ถึงนับว่าลาก กันคลิกธรรมดากลายเป็นลาก
      if (!d.moved && Math.abs(dx) > 4) {
        d.moved = true
        el.setPointerCapture(e.pointerId)
        el.classList.add('is-dragging')
      }
      if (d.moved) el.scrollLeft = d.left - dx
    },
    onPointerUp: end,
    onPointerCancel: end,
    onDragStart: (e: { preventDefault: () => void }) => e.preventDefault(),
  }
}

export default function LandingPage() {
  const featureScroll = useDragScroll<HTMLUListElement>()
  return (
    <div className="lp">
      <header className="lp-nav lp-wrap">
        <Link to="/" className="lp-brand">
          <img src="/logo-light.png" alt="DormMate" width="180" height="38" />
        </Link>
        <nav className="lp-links" aria-label="เมนูหลัก">
          <a href="#features">ฟีเจอร์</a>
          <a href="#categories">งานซ่อม</a>
          <a href="#roles">ใครใช้ได้บ้าง</a>
          <a href="#process">ขั้นตอน</a>
        </nav>
        <Link to="/login" className="lp-btn lp-btn-mint">
          เข้าสู่ระบบ
        </Link>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero-copy lp-wrap">
            <h1>
              ห้องมีปัญหา
              <span>แจ้งซ่อมได้ทันที</span>
            </h1>
            <p>
              DormMate รวมการแจ้งซ่อมของทุกห้องไว้ที่เดียว ผู้อยู่อาศัยแจ้งและติดตามได้เอง
              นิติบุคคลรับเรื่องและอัปเดตได้ในหน้าเดียว
            </p>
            <div className="lp-actions">
              <Link to="/login" className="lp-btn lp-btn-mint">
                เข้าสู่ระบบ
              </Link>
              <a href="#process" className="lp-btn lp-btn-ghost">
                ดูขั้นตอนการแจ้งซ่อม
              </a>
            </div>
          </div>
          {/* ขอบล่างเป็นคลื่นสองชั้น: มิ้นต์โปร่งด้านหลัง ขาวด้านหน้าต่อกับเนื้อหา */}
          <svg className="lp-wave" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 58C240 128 480 8 760 58s480 62 680-28V140H0z" fill="var(--mint)" opacity="0.55" />
            <path d="M0 96c260 54 520-56 800-6s460 45 640-20V160H0z" fill="var(--surface)" />
          </svg>
        </section>

        <section id="features" className="lp-section lp-wrap">
          <div className="lp-head">
            <h2>
              ทุกเรื่องซ่อมในห้อง
              <span>จบในที่เดียว</span>
            </h2>
            <p>ไม่ต้องโทรตาม ไม่ต้องจดใส่กระดาษ ทุกคำร้องมีสถานะให้ดูเสมอ</p>
          </div>
          <ul
            className="lp-features"
            {...featureScroll}
            tabIndex={0}
            aria-label="ฟีเจอร์ เลื่อนดูด้านข้างได้"
          >
            {FEATURES.map((f) => (
              <li key={f.title}>
                <span className="lp-badge">
                  <Icon name={f.icon} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="categories" className="lp-band">
          <div className="lp-wrap lp-band-inner">
            <div>
              <h2>รองรับงานซ่อมทุกหมวดในห้อง</h2>
              <p>เลือกหมวดตอนแจ้ง นิติบุคคลส่งช่างที่ตรงงานได้เร็วขึ้น</p>
            </div>
            <ul className="lp-cats">
              {CATEGORIES.map((c: Category) => (
                <li key={c}>
                  <span className="lp-ring">
                    <Icon name={c} />
                  </span>
                  {CATEGORY_LABEL[c]}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-section lp-wrap lp-stats-wrap">
          <h2>
            ตัวเลขของอาคาร
            <span>ที่ดูแลด้วย DormMate</span>
          </h2>
          <dl className="lp-stats">
            {STATS.map((s) => (
              <div key={s.label}>
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="roles" className="lp-section lp-wrap">
          <div className="lp-head">
            <h2>ใช้ได้ทั้งคนในห้องและนิติบุคคล</h2>
          </div>
          <ul className="lp-roles">
            {ROLES.map((r) => (
              <li key={r.title}>
                {/* TODO: ใส่รูปจริง */}
                <div className="lp-photo" aria-hidden="true" />
                <h3>{r.title}</h3>
                <p>{r.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="process" className="lp-wrap">
          <div className="lp-process">
            <div className="lp-process-copy">
              <h2>
                แจ้งครั้งเดียว
                <span>รู้ทุกขั้นตอน</span>
              </h2>
              <p>คำร้องเดินตามลำดับนี้เสมอ ข้ามขั้นไม่ได้ คุณจึงรู้ว่างานอยู่ตรงไหน</p>
              <Link to="/login" className="lp-btn lp-btn-mint">
                เริ่มแจ้งซ่อม
              </Link>
            </div>
            <ol className="lp-steps">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="lp-step-no">{i + 1}</span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div>
            <p className="lp-brand"><img src="/logo-light.png" alt="DormMate" width="180" height="38" /></p>
            <p>ระบบแจ้งซ่อมสำหรับคอนโดและหอพัก</p>
          </div>
          <div>
            <h3>เมนู</h3>
            <a href="#features">ฟีเจอร์</a>
            <a href="#categories">งานซ่อม</a>
            <a href="#process">ขั้นตอน</a>
            <Link to="/login">เข้าสู่ระบบ</Link>
          </div>
          <div>
            {/* TODO: ข้อมูลติดต่อจริงของอาคาร */}
            <h3>ติดต่อนิติบุคคล</h3>
            <p>โทร —</p>
            <p>อีเมล —</p>
            <p>ที่อยู่ —</p>
          </div>
        </div>
        <div className="lp-wrap">
          <p className="lp-copy">© {new Date().getFullYear()} DormMate</p>
        </div>
      </footer>
    </div>
  )
}

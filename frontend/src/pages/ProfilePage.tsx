import { useRef, useState, type FormEvent } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { logout, updateMe } from '../api/api.ts'
import { formatDate } from '../api/format.ts'
import { changeEmail, changePassword, emailOf } from '../api/profile.ts'
import { ROLE_LABEL, type ResidentContext } from '../components/ResidentLayout.tsx'
import './Repairs.css'
import './Profile.css'

type Mode = 'view' | 'edit' | 'password'
type Errors = Record<string, string>

// ตัวย่อในวงกลม: ข้ามสระหน้า (เ แ โ ใ ไ) ให้ได้พยัญชนะตัวแรก
const initial = (name: string) => name.trim().replace(/^[เแโใไ]/, '').charAt(0) || '?'

const PHONE_RE = /^0\d{9}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function Field({ id, label, error, ...input }: { id: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="rp-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} aria-invalid={Boolean(error)} aria-describedby={error ? `err-${id}` : undefined} {...input} />
      {error && <p id={`err-${id}`} className="rp-error">{error}</p>}
    </div>
  )
}

export default function ProfilePage() {
  const { user, setUser } = useOutletContext<ResidentContext>()
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('view')
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const logoutRef = useRef<HTMLDialogElement>(null)

  // ฟอร์มแก้โปรไฟล์
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  // ฟอร์มรหัสผ่าน
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')

  const email0 = emailOf(user)

  function open(m: Mode) {
    setErrors({})
    setMessage('')
    if (m === 'edit') {
      setName(user.name)
      setPhone(user.phone)
      setEmail(email0)
    }
    if (m === 'password') {
      setCurrent('')
      setNext('')
      setConfirm('')
    }
    setMode(m)
  }

  // หา error แล้วโฟกัสช่องแรกที่ผิด; คืน true ถ้าผ่าน
  function check(found: Errors) {
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) formRef.current?.querySelector<HTMLElement>(`#${first}`)?.focus()
    return !first
  }
  const clear = (f: string) =>
    setErrors((e) => {
      const n = { ...e }
      delete n[f]
      return n
    })

  async function saveProfile(e: FormEvent) {
    e.preventDefault()
    const found: Errors = {}
    if (!name.trim()) found.name = 'กรุณากรอกชื่อ'
    else if (name.trim().length < 2) found.name = 'ชื่อต้องยาวอย่างน้อย 2 ตัวอักษร'
    if (!PHONE_RE.test(phone)) found.phone = 'เบอร์โทรต้องเป็นตัวเลข 10 หลัก ขึ้นต้นด้วย 0'
    if (!EMAIL_RE.test(email.trim())) found.email = 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@example.com'
    if (!check(found)) return
    setBusy(true)
    try {
      const updated = await updateMe({ name: name.trim(), phone })
      if (email.trim() !== email0) await changeEmail(user, email.trim())
      setUser(updated)
      setMode('view')
      setMessage('บันทึกโปรไฟล์แล้ว')
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ กรุณาลองใหม่' })
    } finally {
      setBusy(false)
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault()
    const found: Errors = {}
    if (!current) found.current = 'กรุณากรอกรหัสผ่านปัจจุบัน'
    if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next))
      found.next = 'รหัสใหม่ต้องยาวอย่างน้อย 8 ตัว มีทั้งตัวอักษรและตัวเลข'
    else if (next === current) found.next = 'รหัสใหม่ต้องไม่ซ้ำรหัสเดิม'
    if (confirm !== next) found.confirm = 'รหัสใหม่ทั้งสองช่องไม่ตรงกัน'
    if (!check(found)) return
    setBusy(true)
    try {
      await changePassword(user, current, next)
      setMode('view')
      setMessage('เปลี่ยนรหัสผ่านแล้ว')
    } catch (err) {
      check({ current: err instanceof Error ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ' })
    } finally {
      setBusy(false)
    }
  }

  function handleLogout() {
    logout()
    navigate('/')
  }

  const actions = (label: string) => (
    <div className="rp-actions">
      <button type="submit" className="db-btn db-btn-primary" disabled={busy}>{busy ? 'กำลังบันทึก…' : label}</button>
      <button type="button" className="db-btn" onClick={() => setMode('view')}>ยกเลิก</button>
    </div>
  )

  return (
    <>
      <header className="db-top">
        <div>
          <h1>โปรไฟล์</h1>
          <p className="db-muted">ข้อมูลส่วนตัวและการเข้าสู่ระบบ</p>
        </div>
      </header>

      {message && <p className="pf-saved" role="status">{message}</p>}

      <section className="db-card pf-head">
        <span className="pf-avatar" aria-hidden="true">{initial(user.name)}</span>
        <div>
          <h2>{user.name}</h2>
          <p className="db-muted">ห้อง {user.roomNo} · {ROLE_LABEL[user.role]}</p>
          <p className="db-muted">เป็นสมาชิกตั้งแต่ {formatDate(user.createdAt)}</p>
        </div>
      </section>

      {mode === 'view' && (
        <section className="db-card pf-card">
          <h2>ข้อมูลส่วนตัว</h2>
          <dl className="rp-facts pf-facts">
            <div><dt>ชื่อ</dt><dd>{user.name}</dd></div>
            <div><dt>เบอร์โทร</dt><dd>{user.phone || '—'}</dd></div>
            <div><dt>อีเมล</dt><dd>{email0}</dd></div>
            <div><dt>เลขห้อง</dt><dd>{user.roomNo}</dd></div>
          </dl>
          <div className="rp-actions">
            <button type="button" className="db-btn db-btn-primary" onClick={() => open('edit')}>แก้ไขโปรไฟล์</button>
            <button type="button" className="db-btn" onClick={() => open('password')}>เปลี่ยนรหัสผ่าน</button>
            <button type="button" className="db-btn rp-btn-danger pf-logout" onClick={() => logoutRef.current?.showModal()}>
              ออกจากระบบ
            </button>
          </div>
        </section>
      )}

      {mode === 'edit' && (
        <form ref={formRef} className="db-card rp-form pf-card" onSubmit={saveProfile} noValidate>
          <h2>แก้ไขโปรไฟล์</h2>
          <Field id="name" label="ชื่อ" value={name} maxLength={100} autoComplete="name" error={errors.name}
            onChange={(e) => { setName(e.target.value); clear('name') }} />
          <Field id="phone" label="เบอร์โทร" value={phone} inputMode="tel" maxLength={10} autoComplete="tel" placeholder="0812345678"
            error={errors.phone} onChange={(e) => { setPhone(e.target.value.replace(/\D/g, '')); clear('phone') }} />
          <Field id="email" label="อีเมล" type="email" value={email} autoComplete="email" error={errors.email}
            onChange={(e) => { setEmail(e.target.value); clear('email') }} />
          <p className="db-muted pf-hint">เลขห้อง ({user.roomNo}) และบทบาท ({ROLE_LABEL[user.role]}) แก้ได้เฉพาะนิติบุคคล</p>
          {errors.form && <p className="rp-error" role="alert">{errors.form}</p>}
          {actions('บันทึก')}
        </form>
      )}

      {mode === 'password' && (
        <form ref={formRef} className="db-card rp-form pf-card" onSubmit={savePassword} noValidate>
          <h2>เปลี่ยนรหัสผ่าน</h2>
          <Field id="current" label="รหัสผ่านปัจจุบัน" type="password" value={current} autoComplete="current-password"
            error={errors.current} onChange={(e) => { setCurrent(e.target.value); clear('current') }} />
          <Field id="next" label="รหัสผ่านใหม่" type="password" value={next} autoComplete="new-password"
            error={errors.next} onChange={(e) => { setNext(e.target.value); clear('next') }} />
          <p className="db-muted pf-hint">อย่างน้อย 8 ตัว มีทั้งตัวอักษรและตัวเลข และไม่ซ้ำรหัสเดิม</p>
          <Field id="confirm" label="ยืนยันรหัสผ่านใหม่" type="password" value={confirm} autoComplete="new-password"
            error={errors.confirm} onChange={(e) => { setConfirm(e.target.value); clear('confirm') }} />
          {actions('เปลี่ยนรหัสผ่าน')}
        </form>
      )}

      <dialog ref={logoutRef} className="rp-dialog" aria-labelledby="logout-title">
        <h2 id="logout-title">ออกจากระบบ?</h2>
        <p>คุณจะต้องเข้าสู่ระบบใหม่เพื่อใช้งาน DormMate</p>
        <div className="rp-actions">
          <button type="button" className="db-btn" onClick={() => logoutRef.current?.close()} autoFocus>อยู่ต่อ</button>
          <button type="button" className="db-btn rp-btn-danger-solid" onClick={handleLogout}>ออกจากระบบ</button>
        </div>
      </dialog>
    </>
  )
}

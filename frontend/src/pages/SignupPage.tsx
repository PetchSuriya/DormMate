import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, register } from '../api/api.ts'
import { USE_MOCK } from '../api/mode.ts'
import {
  SIGNUP_ROLE_LABEL,
  createSignup,
  validateSignup,
  type Signup,
  type SignupErrors,
  type SignupInput,
  type SignupRole,
} from '../api/residents.ts'
import { PASSWORD_RULE } from '../api/profile.ts'
import DormBuilding from '../components/DormBuilding.tsx'
import './LoginPage.css'

const EMPTY: SignupInput = { name: '', email: '', phone: '', password: '', roomNo: '', role: '' }
// ลำดับช่องบนหน้าจอ ใช้หาช่องแรกที่ต้องแก้
const ORDER: (keyof SignupInput)[] = ['role', 'roomNo', 'phone', 'name', 'email', 'password']

function Field({ id, label, error, hint, ...input }: { id: string; label: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} aria-invalid={Boolean(error)} aria-describedby={note} {...input} />
      {error ? <p className="field-error" id={note}>{error}</p> : hint && <p className="su-hint" id={note}>{hint}</p>}
    </div>
  )
}

// สมัครสมาชิก — โหมดจำลอง: ส่งคำขอแล้วรอนิติบุคคลอนุมัติที่หน้า /admin/residents
// ต่อ backend จริง: POST /auth/register ได้ token เลย พาเข้าหน้าแรกทันที
export default function SignupPage() {
  const navigate = useNavigate()
  const [v, setV] = useState<SignupInput>(EMPTY)
  const [errors, setErrors] = useState<SignupErrors>({})
  const [formError, setFormError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState<Signup | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const doneRef = useRef<HTMLHeadingElement>(null)

  // ส่งแล้วฟอร์มหายไป: ย้ายโฟกัสไปหัวข้อผลลัพธ์ และเลื่อนขึ้นบนสุด
  useEffect(() => {
    if (!sent) return
    window.scrollTo(0, 0)
    doneRef.current?.focus()
  }, [sent])

  function set<K extends keyof SignupInput>(key: K, value: SignupInput[K]) {
    setV((old) => ({ ...old, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const text = (key: Exclude<keyof SignupInput, 'role'>) => ({
    id: key,
    value: v[key],
    error: errors[key],
    onChange: (e: { target: HTMLInputElement }) => set(key, e.target.value),
  })

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError('')
    const found = validateSignup(v)
    setErrors(found)
    const first = ORDER.find((k) => found[k])
    if (first) return formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus()
    setSubmitting(true)
    try {
      if (USE_MOCK) return setSent(await createSignup(v))
      const role = v.role as SignupRole // validateSignup ตรวจแล้วว่าไม่ว่าง
      await register({ name: v.name.trim(), email: v.email.trim().toLowerCase(), password: v.password, roomNo: v.roomNo.trim(), phone: v.phone.trim(), role })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setSubmitting(false)
      if (err instanceof ApiError && err.code === 'EMAIL_EXISTS') {
        setErrors({ email: 'อีเมลนี้มีบัญชีแล้ว ลองเข้าสู่ระบบ' })
        return formRef.current?.querySelector<HTMLInputElement>('[name="email"]')?.focus()
      }
      setFormError(err instanceof Error ? err.message : 'สมัครไม่สำเร็จ ลองใหม่อีกครั้ง')
    }
  }

  return (
    <div className="login">
      <div className="login-art">
        <DormBuilding />
      </div>

      <main className="login-sheet">
        <div className="login-inner">
          <Link to="/" className="login-brand" aria-label="DormMate กลับหน้าแรก">
            <img src="/logo.png" alt="" width="240" height="51" />
          </Link>

          {sent ? (
            <>
              <h1 ref={doneRef} tabIndex={-1} className="su-done">ส่งคำขอแล้ว</h1>
              <p className="login-lead">รอนิติบุคคลตรวจและอนุมัติ อนุมัติแล้วเข้าสู่ระบบด้วยอีเมลและรหัสผ่านที่ตั้งไว้ได้เลย</p>
              <dl className="su-summary">
                <dt>ชื่อ</dt><dd>{sent.name}</dd>
                <dt>ห้อง</dt><dd>{sent.roomNo} ({SIGNUP_ROLE_LABEL[sent.role]})</dd>
                <dt>อีเมล</dt><dd>{sent.email}</dd>
                <dt>เบอร์โทร</dt><dd>{sent.phone}</dd>
              </dl>
              <Link to="/login" className="login-submit su-link">ไปหน้าเข้าสู่ระบบ</Link>
              <p className="login-help">ข้อมูลไม่ถูกต้อง ติดต่อนิติบุคคลของอาคาร</p>
            </>
          ) : (
            <>
              <h1>สมัครสมาชิก</h1>
              <p className="login-lead">สำหรับเจ้าของห้องและผู้เช่า {USE_MOCK ? 'นิติบุคคลจะตรวจข้อมูลก่อนเปิดใช้บัญชี' : 'สมัครแล้วเข้าใช้งานได้ทันที'}</p>

              <form ref={formRef} onSubmit={handleSubmit} noValidate>
                {formError && <div className="login-alert" role="alert">{formError}</div>}

                <fieldset className="su-roles" role="radiogroup" aria-invalid={Boolean(errors.role)} aria-describedby={errors.role ? 'role-error' : undefined}>
                  <legend>คุณเป็น</legend>
                  <div>
                    {(Object.keys(SIGNUP_ROLE_LABEL) as SignupRole[]).map((r) => (
                      <label key={r} className="su-role">
                        <input type="radio" name="role" value={r} checked={v.role === r} onChange={() => set('role', r)} />
                        {SIGNUP_ROLE_LABEL[r]}
                      </label>
                    ))}
                  </div>
                  {errors.role && <p className="field-error" id="role-error">{errors.role}</p>}
                </fieldset>

                <div className="su-pair">
                  <Field label="เลขห้อง" inputMode="numeric" maxLength={3} autoComplete="off" {...text('roomNo')} />
                  <Field label="เบอร์โทร" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" {...text('phone')} />
                </div>
                <Field label="ชื่อและนามสกุล" autoComplete="name" maxLength={100} {...text('name')} />
                <Field label="อีเมล" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} hint="ใช้เข้าสู่ระบบ" {...text('email')} />

                <div className="field">
                  <label htmlFor="password">ตั้งรหัสผ่าน</label>
                  <div className="password-wrap">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      maxLength={72} // backend เข้ารหัสได้ไม่เกิน 72 ตัว
                      value={v.password}
                      onChange={(e) => set('password', e.target.value)}
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={errors.password ? 'password-error' : 'password-hint'}
                    />
                    <button type="button" className="password-toggle" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}>
                      {showPassword ? 'ซ่อน' : 'แสดง'}
                    </button>
                  </div>
                  {errors.password ? <p className="field-error" id="password-error">{errors.password}</p> : <p className="su-hint" id="password-hint">{PASSWORD_RULE}</p>}
                </div>

                <button className="login-submit" type="submit" disabled={submitting} aria-busy={submitting}>
                  {USE_MOCK ? (submitting ? 'กำลังส่งคำขอ…' : 'ส่งคำขอสมัคร') : submitting ? 'กำลังสมัคร…' : 'สมัครสมาชิก'}
                </button>
              </form>

              <p className="login-switch">มีบัญชีแล้ว? <Link to="/login">เข้าสู่ระบบ</Link></p>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

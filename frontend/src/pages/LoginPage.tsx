import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, login } from '../api/api.ts'
import { USE_MOCK } from '../api/mode.ts'
import DormBuilding from '../components/DormBuilding.tsx'
import './LoginPage.css'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// แสดงเฉพาะตอนพัฒนา: กดแล้วกรอกบัญชีทดสอบให้ (ตาม docs/api-spec.md)
const TEST_ACCOUNTS = [
  { label: 'เจ้าของห้อง', email: 'owner@dormmate.test' },
  { label: 'ผู้เช่า', email: 'tenant@dormmate.test' },
  { label: 'นิติบุคคล', email: 'admin@dormmate.test' },
]

type FieldErrors = { email?: string; password?: string }

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {}
  if (!email.trim()) errors.email = 'กรอกอีเมล'
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@example.com'
  if (!password) errors.password = 'กรอกรหัสผ่าน'
  return errors
}

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const errors = validate(email, password)
    setFieldErrors(errors)
    setFormError('')
    if (errors.email || errors.password) return

    setSubmitting(true)
    try {
      const user = await login(email.trim(), password)
      navigate(user.role === 'admin' ? '/admin' : '/dashboard', { replace: true })
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง')
      setSubmitting(false)
    }
  }

  function fillTestAccount(testEmail: string) {
    setEmail(testEmail)
    setPassword('password123')
    setFieldErrors({})
    setFormError('')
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
          <h1>เข้าสู่ระบบ</h1>
          <p className="login-lead">แจ้งซ่อมและติดตามคำร้องของห้องคุณได้จากที่นี่</p>

          <form onSubmit={handleSubmit} noValidate>
            {formError && (
              <div className="login-alert" role="alert">
                {formError}
              </div>
            )}

            <div className="field">
              <label htmlFor="email">อีเมล</label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!fieldErrors.email}
                aria-describedby={fieldErrors.email ? 'email-error' : undefined}
              />
              {fieldErrors.email && (
                <p className="field-error" id="email-error">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="password">รหัสผ่าน</label>
              <div className="password-wrap">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={!!fieldErrors.password}
                  aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                >
                  {showPassword ? 'ซ่อน' : 'แสดง'}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="field-error" id="password-error">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button className="login-submit" type="submit" disabled={submitting} aria-busy={submitting}>
              {submitting ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
            </button>
          </form>

          {USE_MOCK && <p className="login-switch">ยังไม่มีบัญชี? <Link to="/signup">สมัครสมาชิก</Link></p>}
          <p className="login-help">{USE_MOCK ? 'ลืมรหัสผ่าน' : 'ยังไม่มีบัญชีหรือลืมรหัสผ่าน'} ติดต่อนิติบุคคลของอาคาร</p>

          {import.meta.env.DEV && (
            <section className="login-dev" aria-label="บัญชีทดสอบ">
              <p>บัญชีทดสอบ (เห็นเฉพาะตอนพัฒนา)</p>
              <div>
                {TEST_ACCOUNTS.map((a) => (
                  <button key={a.email} type="button" onClick={() => fillTestAccount(a.email)}>
                    {a.label}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

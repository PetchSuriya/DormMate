import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'
import './Toast.css'

// แถบแจ้งเตือนมุมล่าง หายเองหลัง 6 วินาที แต่หยุดนับขณะเมาส์ชี้หรือโฟกัสอยู่
export default function Toast({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused) return
    const t = setTimeout(onClose, 6000)
    return () => clearTimeout(t)
  }, [paused, onClose])

  return (
    <div
      className="ts"
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="ts-mark"><Icon d={ICON.check} /></span>
      <div className="ts-body">{children}</div>
      <button type="button" className="ts-close" aria-label="ปิดการแจ้งเตือน" onClick={onClose}>×</button>
    </div>
  )
}

import type { Category } from '../api/types.ts'
import { Icon } from './Icon.tsx'
import { ICON } from './icons.ts'
import './CategoryIcon.css'

const PATH: Record<Category, string> = {
  electrical: ICON.bolt,
  plumbing: ICON.drop,
  air_conditioner: ICON.snow,
  furniture: ICON.chair,
  internet: ICON.wifi,
  other: ICON.repair,
}

// ไอคอนหมวดคำร้องในกล่องสี — ชื่อหมวดแสดงเป็นตัวหนังสือข้าง ๆ เสมอ ไอคอนจึงซ่อนจากโปรแกรมอ่านหน้าจอ
export default function CategoryIcon({ category, size = 'md' }: { category: Category; size?: 'sm' | 'md' }) {
  return (
    <span className={`cat-icon is-${category} is-${size}`} aria-hidden="true">
      <Icon d={PATH[category]} />
    </span>
  )
}

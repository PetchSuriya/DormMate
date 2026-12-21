import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import type { AdminContext } from '../components/AdminLayout.tsx'
import { listRepairs, updateRepairStatus } from '../api/api.ts'
import { formatDate, formatDateTime, repairNo } from '../api/format.ts'
import { CATEGORY_LABEL, STATUSES, STATUS_LABEL, type Repair, type RepairStatus, type UpdateStatusBody } from '../api/types.ts'
import CategoryIcon from '../components/CategoryIcon.tsx'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Admin.css'

type Filter = RepairStatus | 'all'

// ปุ่มเลื่อนสถานะทีละขั้น — เสร็จแล้ว/ยกเลิกแล้ว ไม่มีขั้นต่อไป
const NEXT: Partial<Record<RepairStatus, { to: UpdateStatusBody['status']; label: string; hint: string }>> = {
  pending: {
    to: 'in_progress',
    label: 'รับเรื่อง · เปลี่ยนเป็นกำลังดำเนินการ',
    hint: 'หลังรับเรื่อง ลูกบ้านจะยกเลิกคำร้องนี้เองไม่ได้แล้ว',
  },
  in_progress: {
    to: 'done',
    label: 'ซ่อมเสร็จ · เปลี่ยนเป็นเสร็จแล้ว',
    hint: 'ใช้เมื่อช่างซ่อมเสร็จและตรวจงานเรียบร้อยแล้ว',
  },
}
const CLOSED_REASON: Partial<Record<RepairStatus, string>> = {
  done: 'คำร้องนี้ซ่อมเสร็จแล้ว ปิดงานเรียบร้อย ไม่ต้องดำเนินการต่อ',
  cancelled: 'คำร้องนี้ถูกยกเลิกแล้ว จึงไม่ต้องดำเนินการต่อ',
}
const NOTE_MAX = 500

export default function AdminRepairsPage() {
  const { refreshCounts } = useOutletContext<AdminContext>()
  const { id } = useParams()
  const navigate = useNavigate()
  const [repairs, setRepairs] = useState<Repair[] | null>(null)
  const [error, setError] = useState('')
  const [params] = useSearchParams()
  const [filter, setFilter] = useState<Filter>('all')
  // มาจากแผงห้องในหน้าลูกบ้าน (?room=412) — เก็บใน state เพราะกดแถวแล้ว URL เปลี่ยน
  const [room, setRoom] = useState(params.get('room') ?? '')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [done, setDone] = useState('')
  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    // shortcut: ดึงครั้งเดียว 100 รายการแล้วกรองในเครื่อง ถ้าคำร้องเกินนี้ค่อยใช้ ?status= กับแบ่งหน้า
    listRepairs({ limit: 100 })
      .then((res) => setRepairs(res.data))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดคำร้องไม่สำเร็จ'))
  }, [])

  // เปลี่ยนคำร้องที่เลือก: ล้างช่องข้อความ และบนจอแคบเลื่อนไปที่แผงรายละเอียด
  useEffect(() => {
    setNote('')
    setSaveError('')
    if (id && !window.matchMedia('(min-width: 1200px)').matches) panelRef.current?.scrollIntoView({ block: 'start' })
  }, [id])

  const inRoom = (repairs ?? []).filter((r) => !room || r.roomNo === room)
  const count = (f: Filter) => inRoom.filter((r) => f === 'all' || r.status === f).length
  const shown = inRoom.filter((r) => filter === 'all' || r.status === filter)
  const selected = repairs?.find((r) => r.id === id) ?? null
  const next = selected ? NEXT[selected.status] : undefined

  async function handleAdvance(e: FormEvent) {
    e.preventDefault()
    if (!selected || !next) return
    setSaving(true)
    setSaveError('')
    try {
      const msg = note.trim()
      const updated = await updateRepairStatus(selected.id, { status: next.to, ...(msg ? { adminNote: msg } : {}) })
      setRepairs((list) => list?.map((r) => (r.id === updated.id ? updated : r)) ?? null)
      setNote('')
      setDone(`อัปเดต ${repairNo(updated.id)} เป็น "${STATUS_LABEL[updated.status]}" แล้ว · ระบบแจ้งเตือนลูกบ้านห้อง ${updated.roomNo} แล้ว`)
      refreshCounts()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'เปลี่ยนสถานะไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <header className="db-top">
        <div>
          <h1>คำร้องแจ้งซ่อม</h1>
          <p className="db-muted">คำร้องจากลูกบ้านทุกห้อง เรียงจากล่าสุด</p>
        </div>
      </header>

      {done && (
        <div className="ad-success" role="status">
          <Icon d={ICON.check} />
          <p>{done}</p>
          <button type="button" className="ad-success-close" aria-label="ปิดข้อความ" onClick={() => setDone('')}>×</button>
        </div>
      )}

      {room && (
        <p className="ad-room-filter">
          เฉพาะห้อง <strong>{room}</strong>
          <button type="button" className="ad-success-close" aria-label={`เลิกกรองห้อง ${room}`} onClick={() => setRoom('')}>×</button>
        </p>
      )}

      <div className="rp-tabs" role="group" aria-label="กรองตามสถานะ">
        {(['all', ...STATUSES] as Filter[]).map((f) => (
          <button key={f} type="button" className="rp-tab" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'ทั้งหมด' : STATUS_LABEL[f]} {repairs && count(f)}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert">{error}</p>
      ) : !repairs ? (
        <p>กำลังโหลด…</p>
      ) : (
        <div className={selected ? 'ad-split has-panel' : 'ad-split'}>
          <div className="db-card ad-table-wrap">
            {shown.length === 0 ? (
              <p className="ad-table-empty">{filter === 'all' ? 'ยังไม่มีคำร้อง' : `ไม่มีคำร้องที่${STATUS_LABEL[filter]}`}</p>
            ) : (
              <table className="ad-table ad-replist">
                <thead>
                  <tr>
                    <th scope="col">เลขคำร้อง</th>
                    <th scope="col">ห้อง</th>
                    <th scope="col">เรื่อง</th>
                    <th scope="col">วันที่แจ้ง</th>
                    <th scope="col">สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr
                      key={r.id}
                      className={r.id === id ? 'is-selected' : undefined}
                      // กดตรงไหนของแถวก็เปิดได้ (เมาส์) — คีย์บอร์ดใช้ลิงก์เลขคำร้อง
                      onClick={() => navigate(`/admin/repairs/${r.id}`)}
                    >
                      <td>
                        <Link to={`/admin/repairs/${r.id}`} className="ad-no" aria-current={r.id === id ? 'true' : undefined} onClick={(e) => e.stopPropagation()}>
                          {repairNo(r.id)}
                        </Link>
                      </td>
                      <td className="ad-room">{r.roomNo}</td>
                      <td>
                        <span className="ad-subject">
                          <CategoryIcon category={r.category} size="sm" />
                          {r.title}
                        </span>
                      </td>
                      <td className="db-muted ad-nowrap">{formatDate(r.createdAt)}</td>
                      <td><span className={`rp-status is-${r.status}`}>{STATUS_LABEL[r.status]}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <section ref={panelRef} className="db-card ad-panel ad-detail" aria-label="รายละเอียดคำร้อง">
            {!id ? (
              <p className="db-muted">กดเลขคำร้องในตารางเพื่อดูรายละเอียดและเปลี่ยนสถานะ</p>
            ) : !selected ? (
              <p>ไม่พบคำร้องนี้</p>
            ) : (
              <>
                <div className="ad-detail-head">
                  <div>
                    <p className="db-muted">{repairNo(selected.id)}</p>
                    <h2>{selected.title}</h2>
                  </div>
                  <Link to="/admin/repairs" className="ad-detail-close" aria-label="ปิดรายละเอียด">×</Link>
                </div>
                <span className={`rp-status rp-status-lg is-${selected.status}`}>{STATUS_LABEL[selected.status]}</span>

                <dl className="ad-facts">
                  <div><dt>ห้อง</dt><dd>{selected.roomNo}</dd></div>
                  <div><dt>ผู้แจ้ง</dt><dd>{selected.residentName}</dd></div>
                  <div><dt>หมวด</dt><dd className="ad-subject"><CategoryIcon category={selected.category} size="sm" />{CATEGORY_LABEL[selected.category]}</dd></div>
                  <div><dt>วันที่แจ้ง</dt><dd>{formatDateTime(selected.createdAt)}</dd></div>
                </dl>

                <div className="ad-symptom">
                  <h3>รายละเอียดอาการ</h3>
                  <p>{selected.detail}</p>
                </div>

                {selected.adminNote && (
                  <div className="ad-note-sent">
                    <h3>ข้อความล่าสุดถึงลูกบ้าน</h3>
                    <p>{selected.adminNote}</p>
                    <p className="db-muted">อัปเดต {formatDateTime(selected.updatedAt)}</p>
                  </div>
                )}

                {next ? (
                  <form className="ad-advance" onSubmit={handleAdvance}>
                    <div className="rp-field">
                      <label htmlFor="ad-note">ข้อความถึงลูกบ้าน <span className="db-muted">(ไม่บังคับ)</span></label>
                      <textarea
                        id="ad-note"
                        rows={3}
                        maxLength={NOTE_MAX}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="เช่น ช่างจะเข้าไปดูพรุ่งนี้ 10:00 น."
                        aria-describedby="ad-note-count"
                      />
                      <p id="ad-note-count" className="db-muted ad-count">{note.length}/{NOTE_MAX}</p>
                    </div>
                    {saveError && <p className="rp-error" role="alert">{saveError}</p>}
                    <button type="submit" className="db-btn db-btn-primary ad-advance-btn" disabled={saving} aria-describedby="ad-advance-hint">
                      {saving ? 'กำลังบันทึก…' : next.label}
                    </button>
                    <p id="ad-advance-hint" className="db-muted">{next.hint}</p>
                  </form>
                ) : (
                  <p className="ad-closed">{CLOSED_REASON[selected.status]}</p>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}

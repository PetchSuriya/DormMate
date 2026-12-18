import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import type { ResidentContext } from '../components/ResidentLayout.tsx'
import { PARCEL_STATUS_LABEL, getParcel, parcelNo, simulatePickup, type Parcel } from '../api/parcel.ts'
import { formatDateTime } from '../api/format.ts'
import { Icon } from '../components/Icon.tsx'
import { ICON } from '../components/icons.ts'
import './Repairs.css'
import './Parcels.css'

// shortcut: ลาย QR วาดจากรหัสเพื่อให้เห็นภาพเท่านั้น สแกนไม่ได้ — ใช้ไลบรารี QR หรือรูปจาก backend เมื่อมี endpoint จริง
function FakeQr({ code }: { code: string }) {
  const n = 21
  let seed = Number(code) || 1
  const cells: string[] = []
  const finder = (x: number, y: number) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      seed = (seed * 16807) % 2147483647 // Park–Miller: ผลคูณไม่เกินความละเอียดของ number
      if (!finder(x, y) && seed > 1073741823) cells.push(`M${x} ${y}h1v1h-1z`)
    }
  const box = (x: number, y: number) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`
  return (
    <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} className="pc-qr" role="img" aria-label="QR รับพัสดุ">
      <rect x="-1" y="-1" width={n + 2} height={n + 2} fill="#fff" />
      <path d={cells.join('') + box(0, 0) + box(n - 7, 0) + box(0, n - 7)} fill="var(--ink)" fillRule="evenodd" />
    </svg>
  )
}

export default function ParcelDetailPage() {
  const { user } = useOutletContext<ResidentContext>()
  const { id = '' } = useParams()
  const [parcel, setParcel] = useState<Parcel | null>(null)
  const [error, setError] = useState('')
  const [simError, setSimError] = useState('')
  const [justPicked, setJustPicked] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getParcel(user, id)
      .then(setParcel)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'โหลดพัสดุไม่สำเร็จ'))
  }, [user, id])

  async function confirmPickup() {
    setBusy(true)
    setSimError('')
    try {
      setParcel(await simulatePickup(user, id))
      setJustPicked(true)
    } catch (e) {
      setSimError(e instanceof Error ? e.message : 'ยืนยันไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setBusy(false)
    }
  }

  const back = <Link to="/parcels" className="rp-back"><Icon d={ICON.back} />กลับ</Link>
  if (error) return <>{back}<p role="alert">{error}</p></>
  if (!parcel) return <p>กำลังโหลด…</p>

  return (
    <>
      <header className="db-top">
        <div>
          {back}
          <h1>พัสดุ {parcelNo(parcel)}</h1>
          <p className="db-muted">{parcel.carrier} · มาถึงเมื่อ {formatDateTime(parcel.arrivedAt)}</p>
        </div>
        <span className={`pc-status rp-status-lg is-${parcel.status}`}>{PARCEL_STATUS_LABEL[parcel.status]}</span>
      </header>

      {justPicked && (
        <p className="pc-ok" role="status">ระบบเปลี่ยนสถานะเป็น "รับแล้ว" และบันทึกเวลารับแล้ว</p>
      )}

      <div className="pc-layout">
        <section className="db-card">
          <h2>ข้อมูลพัสดุ</h2>
          <dl className="rp-facts pc-facts">
            <div><dt>ขนส่ง</dt><dd>{parcel.carrier}</dd></div>
            <div><dt>เลขพัสดุ</dt><dd>{parcel.tracking || '—'}</dd></div>
            <div><dt>ห้อง</dt><dd>{parcel.roomNo}</dd></div>
            <div><dt>มาถึงเมื่อ</dt><dd>{formatDateTime(parcel.arrivedAt)}</dd></div>
          </dl>
        </section>

        {parcel.status === 'waiting' ? (
          <section className="db-card pc-code">
            <h2>รหัสรับพัสดุ</h2>
            <p className="db-muted">แสดง QR หรือรหัสนี้ให้เจ้าหน้าที่ที่สำนักงานนิติบุคคล</p>
            <FakeQr code={parcel.pickupCode} />
            <p className="pc-pin" aria-label={`รหัส ${parcel.pickupCode.split('').join(' ')}`}>{parcel.pickupCode}</p>
            <button type="button" className="pc-sim" onClick={confirmPickup} disabled={busy}>
              {busy ? 'กำลังยืนยัน…' : 'จำลอง: เจ้าหน้าที่ยืนยันการรับ'}
            </button>
            <p className="pc-sim-note">ปุ่มนี้มีไว้ทดลอง flow เท่านั้น ในระบบจริงเจ้าหน้าที่เป็นคนกดยืนยันจากฝั่งแอดมิน</p>
            {simError && <p className="rp-error" role="alert">{simError}</p>}
          </section>
        ) : (
          <section className="db-card pc-code">
            <span className="rp-done-mark"><Icon d={ICON.check} /></span>
            <h2>รับพัสดุแล้ว</h2>
            <p className="db-muted">เมื่อ {parcel.pickedAt ? formatDateTime(parcel.pickedAt) : '—'}</p>
          </section>
        )}
      </div>
    </>
  )
}

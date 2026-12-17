export function Icon({ d }: { d: string }) {
  return (
    <svg className="db-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

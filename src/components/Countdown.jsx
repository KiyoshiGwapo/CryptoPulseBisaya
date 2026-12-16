import { useNow } from './PageHead'

function unit(n, label) {
  return (
    <span className="flex items-baseline gap-1">
      <span className="mono text-[22px] font-semibold leading-none tracking-tight text-white">{String(n).padStart(2, '0')}</span>
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{label}</span>
    </span>
  )
}

/** Counts down to `target` (ms). Ticks every second. */
export function Countdown({ target, className = '' }) {
  const now = useNow(1000)
  const diff = Math.max(0, target - now)
  const totalSec = Math.floor(diff / 1000)
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  return (
    <div className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 ${className}`} aria-live="off">
      {days > 0 && unit(days, 'd')}
      {unit(hours, 'h')}
      {unit(mins, 'm')}
      {unit(secs, 's')}
    </div>
  )
}

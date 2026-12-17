import { useEffect, useState } from 'react'

function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  const pad = (value) => String(value).padStart(2, '0')
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
}

export function InterviewTimer({ startedAt = null, endedAt = null, className = '' }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!startedAt || endedAt) return undefined
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [startedAt, endedAt])

  const start = startedAt ? new Date(startedAt).getTime() : null
  const end = endedAt ? new Date(endedAt).getTime() : now
  const elapsed = start ? (end - start) / 1000 : 0

  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-xs tabular-nums ${className}`}>
      {formatDuration(elapsed)}
    </span>
  )
}

import { formatNumber } from '../../lib/format'

const RADIUS = 42
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function DonutChart({ data = [], totalLabel = 'Total', label = 'Distribution' }) {
  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0)

  const segments = data.map((item, index) => {
    const value = Number(item.value) || 0
    const length = total > 0 ? (value / total) * CIRCUMFERENCE : 0
    const previousValue = data
      .slice(0, index)
      .reduce((sum, previous) => sum + (Number(previous.value) || 0), 0)
    const offset = total > 0 ? (previousValue / total) * CIRCUMFERENCE : 0

    return { ...item, value, length, offset }
  })

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={label}>
          <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="#eef2f7" strokeWidth="12" />

          {segments.map((segment) => (
            <circle
              key={segment.key ?? segment.label}
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke={segment.color}
              strokeWidth="12"
              strokeDasharray={`${segment.length} ${CIRCUMFERENCE - segment.length}`}
              strokeDashoffset={-segment.offset}
            />
          ))}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-slate-900">{formatNumber(total)}</span>
          <span className="text-xs text-slate-500">{totalLabel}</span>
        </div>
      </div>

      <ul className="w-full space-y-2.5">
        {data.map((item) => (
          <li
            key={item.key ?? item.label}
            className="flex items-center justify-between gap-3 text-sm"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="truncate text-slate-600">{item.label}</span>
            </span>
            <span className="font-semibold text-slate-800">{formatNumber(item.value ?? 0)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

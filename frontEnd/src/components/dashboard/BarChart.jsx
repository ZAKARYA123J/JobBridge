import { formatNumber } from '../../lib/format'

export function BarChart({ data = [] }) {
  const max = Math.max(...data.map((item) => Number(item.value) || 0), 1)

  return (
    <ul className="space-y-3.5">
      {data.map((item) => {
        const value = Number(item.value) || 0
        const width = value > 0 ? Math.max((value / max) * 100, 4) : 0

        return (
          <li key={item.key ?? item.label}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate text-slate-600">{item.label}</span>
              </span>
              <span className="font-semibold text-slate-800">{formatNumber(value)}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full"
                style={{ width: `${width}%`, backgroundColor: item.color }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../lib/format'

export function Pagination({ meta, onPageChange, className }) {
  if (!meta || meta.last_page <= 1) return null

  const { current_page: current, last_page: last, total, per_page: perPage } = meta
  const from = total === 0 ? 0 : (current - 1) * perPage + 1
  const to = Math.min(current * perPage, total)

  const pages = []
  const start = Math.max(1, current - 2)
  const end = Math.min(last, current + 2)
  for (let page = start; page <= end; page += 1) pages.push(page)

  return (
    <div className={cn('flex flex-col items-center justify-between gap-4 sm:flex-row', className)}>
      <p className="text-sm text-slate-500">
        Showing <span className="font-medium text-slate-700">{from}</span>–
        <span className="font-medium text-slate-700">{to}</span> of{' '}
        <span className="font-medium text-slate-700">{total}</span> results
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(current - 1)}
          disabled={current === 1}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {start > 1 ? (
          <>
            <PageButton page={1} current={current} onClick={onPageChange} />
            {start > 2 ? <span className="px-1 text-slate-400">…</span> : null}
          </>
        ) : null}
        {pages.map((page) => (
          <PageButton key={page} page={page} current={current} onClick={onPageChange} />
        ))}
        {end < last ? (
          <>
            {end < last - 1 ? <span className="px-1 text-slate-400">…</span> : null}
            <PageButton page={last} current={current} onClick={onPageChange} />
          </>
        ) : null}
        <button
          type="button"
          onClick={() => onPageChange(current + 1)}
          disabled={current === last}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

function PageButton({ page, current, onClick }) {
  const active = page === current
  return (
    <button
      type="button"
      onClick={() => onClick(page)}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm font-medium transition',
        active
          ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
          : 'border-slate-200 text-slate-600 hover:bg-slate-50',
      )}
    >
      {page}
    </button>
  )
}

import { cn } from '../../lib/format'

export function Badge({ children, tone = 'bg-slate-100 text-slate-600 ring-slate-200', className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        tone,
        className,
      )}
    >
      {children}
    </span>
  )
}

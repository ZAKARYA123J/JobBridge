import { Link } from 'react-router-dom'
import { BriefcaseBusiness } from 'lucide-react'
import { cn } from '../lib/format'

export function Brand({ to = '/', className, compact = false }) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm shadow-brand-600/30">
        <BriefcaseBusiness className="h-5 w-5" aria-hidden="true" />
      </span>
      {!compact ? (
        <span className="text-lg font-bold tracking-tight text-slate-900">
          Job<span className="text-brand-600">Bridge</span>
        </span>
      ) : null}
    </Link>
  )
}

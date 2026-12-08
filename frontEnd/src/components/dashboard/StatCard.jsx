import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/format'

const tones = {
  brand: 'bg-brand-50 text-brand-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  violet: 'bg-violet-50 text-violet-600',
  sky: 'bg-sky-50 text-sky-600',
  rose: 'bg-rose-50 text-rose-600',
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'brand', to }) {
  const { t } = useTranslation()
  const content = (
    <div className="card flex items-start justify-between gap-3 p-5 transition hover:border-brand-200 hover:shadow-md">
      <div>
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
        {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
      </div>
      <span className={cn('flex h-11 w-11 items-center justify-center rounded-xl', tones[tone] || tones.brand)}>
        <Icon className="h-5 w-5" />
      </span>
    </div>
  )

  if (to) {
    return (
      <Link to={to} className="block">
        {content}
        <span className="sr-only">
          {t('common.view')} {label}
          <ArrowUpRight className="inline h-3 w-3" />
        </span>
      </Link>
    )
  }

  return content
}

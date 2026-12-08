import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function Spinner({ className = 'h-6 w-6', label }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
      <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />
      <span className="text-sm">{label ?? t('spinner.loading')}</span>
    </div>
  )
}

export function PageLoader() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner className="h-8 w-8" label={t('spinner.loadingShort')} />
    </div>
  )
}

import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function ProfileCompletionCard({ profile }) {
  const { t } = useTranslation()
  const percentage = profile?.profile_completion ?? 0
  const missing = profile?.missing_profile_fields || []

  return (
    <section className="card p-6">
      <div className="flex items-center gap-2.5">
        <CheckCircle2 className="h-[18px] w-[18px] text-brand-600" />
        <h2 className="text-base font-semibold text-slate-900">{t('profile.completionTitle')}</h2>
      </div>
      <p className="mt-1 text-sm leading-6 text-slate-500">{t('profile.completionDesc')}</p>
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
          <span>{percentage}%</span>
          <span>{t('candidateDashboard.profileCompletion')}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${percentage}%` }} />
        </div>
      </div>
      {missing.length ? (
        <div className="mt-4">
          <p className="text-xs font-semibold text-slate-700">{t('profile.missingFields')}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {missing.slice(0, 10).map((field) => (
              <li key={field} className="rounded-full bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                {t(`profile.missing.${field}`, { defaultValue: field.replaceAll('_', ' ') })}
              </li>
            ))}
          </ul>
          <Link
            to="/profile"
            className="mt-3 inline-flex text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            {t('profile.completeProfile')} →
          </Link>
        </div>
      ) : null}
    </section>
  )
}

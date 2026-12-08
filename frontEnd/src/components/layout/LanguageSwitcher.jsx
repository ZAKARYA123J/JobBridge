import { useEffect } from 'react'
import { Globe2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES } from '../../i18n'

const languageLabels = {
  en: 'common.english',
  fr: 'common.french',
}

export function LanguageSwitcher({ className = '' }) {
  const { i18n, t } = useTranslation()
  const current = SUPPORTED_LANGUAGES.includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en'

  useEffect(() => {
    if (i18n.resolvedLanguage !== current) i18n.changeLanguage(current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])

  return (
    <label
      className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-slate-600 transition hover:bg-slate-50 ${className}`}
    >
      <Globe2 className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">{t('common.language')}</span>
      <select
        value={current}
        onChange={(event) => i18n.changeLanguage(event.target.value)}
        aria-label={t('common.language')}
        className="cursor-pointer appearance-none bg-transparent pr-1 text-sm font-medium text-slate-700 outline-none"
      >
        {SUPPORTED_LANGUAGES.map((language) => (
          <option key={language} value={language}>
            {t(languageLabels[language])}
          </option>
        ))}
      </select>
    </label>
  )
}

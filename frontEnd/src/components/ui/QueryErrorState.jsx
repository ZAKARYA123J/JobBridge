import { AlertCircle, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from './EmptyState'

export function QueryErrorState({ title, description, onRetry }) {
  const { t } = useTranslation()

  return (
    <div role="alert">
      <EmptyState
        icon={AlertCircle}
        title={title || t('common.errorTitle')}
        description={description || t('common.errorDesc')}
        action={
          onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {t('common.retry')}
            </button>
          ) : null
        }
      />
    </div>
  )
}

import { useState } from 'react'
import { Bell, BellOff, BookmarkPlus, Search, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import {
  useCreateSavedSearch,
  useDeleteSavedSearch,
  useSavedSearches,
  useUpdateSavedSearch,
} from '../../hooks/useSavedSearches'
import { useAuthStore } from '../../stores/authStore'
import { searchFiltersFromState } from '../../lib/filters'
import { cn } from '../../lib/format'

export function SavedSearchesPanel({ filters, onApply }) {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const isCandidate = user?.role === 'CANDIDATE'
  const searchesQuery = useSavedSearches(isCandidate)
  const createSearch = useCreateSavedSearch()
  const updateSearch = useUpdateSavedSearch()
  const deleteSearch = useDeleteSavedSearch()
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)

  if (!isCandidate) return null

  const searches = searchesQuery.data || []

  async function handleSave(event) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    setSaving(true)
    try {
      await createSearch.mutateAsync({
        name: trimmed,
        filters: searchFiltersFromState(filters),
        alerts_enabled: true,
      })
      setName('')
      toast.success(t('offerFilters.saveSearchSuccess'))
    } catch {
      toast.error(t('offerFilters.saveSearchError'))
    } finally {
      setSaving(false)
    }
  }

  async function toggleAlerts(savedSearch) {
    try {
      await updateSearch.mutateAsync({ id: savedSearch.id, alerts_enabled: !savedSearch.alerts_enabled })
    } catch {
      toast.error(t('offerFilters.saveSearchError'))
    }
  }

  async function remove(savedSearch) {
    try {
      await deleteSearch.mutateAsync(savedSearch.id)
    } catch {
      toast.error(t('offerFilters.saveSearchError'))
    }
  }

  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <BookmarkPlus className="h-4 w-4 text-brand-600" />
        {t('offerFilters.savedSearches')}
      </h2>
      <form onSubmit={handleSave} className="mt-3 flex gap-2">
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t('offerFilters.saveSearchPlaceholder')}
          aria-label={t('offerFilters.savedSearchName')}
          maxLength={120}
          className="field-input min-w-0 flex-1"
        />
        <button
          type="submit"
          disabled={saving || !name.trim()}
          className="shrink-0 rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
        >
          {t('offerFilters.saveSearch')}
        </button>
      </form>
      {searches.length === 0 ? (
        <p className="mt-3 text-xs leading-5 text-slate-500">{t('offerFilters.noSavedSearches')}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {searches.map((savedSearch) => (
            <li
              key={savedSearch.id}
              className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2"
            >
              <button
                type="button"
                onClick={() => onApply({ ...savedSearch.filters, page: 1 })}
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-semibold text-slate-700 hover:text-brand-600"
                title={t('offerFilters.apply')}
              >
                <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{savedSearch.name}</span>
              </button>
              <button
                type="button"
                onClick={() => toggleAlerts(savedSearch)}
                aria-label={savedSearch.alerts_enabled ? t('offerFilters.alertsOn') : t('offerFilters.alertsOff')}
                title={savedSearch.alerts_enabled ? t('offerFilters.alertsOn') : t('offerFilters.alertsOff')}
                className={cn(
                  'rounded-lg p-1.5 transition',
                  savedSearch.alerts_enabled
                    ? 'text-brand-600 hover:bg-brand-50'
                    : 'text-slate-400 hover:bg-slate-100',
                )}
              >
                {savedSearch.alerts_enabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => remove(savedSearch)}
                aria-label={t('offerFilters.remove')}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

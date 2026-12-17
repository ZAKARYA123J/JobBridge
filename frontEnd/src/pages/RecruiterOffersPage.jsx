import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Archive,
  Eye,
  Pencil,
  Plus,
  Rocket,
  Search,
  Trash2,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Badge } from '../components/ui/Badge'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { PageLoader } from '../components/ui/Spinner'
import {
  useDeleteOffer,
  useOffers,
  useUpdateOfferStatus,
} from '../hooks/useOffers'
import { cn, formatDate, statusTone } from '../lib/format'
import { enumLabel, statusLabel } from '../lib/enums'

const tabs = [
  { value: '', labelKey: 'recruiterOffers.tabAll' },
  { value: 'PUBLISHED', labelKey: 'recruiterOffers.tabPublished' },
  { value: 'DRAFT', labelKey: 'recruiterOffers.tabDrafts' },
  { value: 'CLOSED', labelKey: 'recruiterOffers.tabClosed' },
]

export function RecruiterOffersPage() {
  const { t } = useTranslation()
  const [tab, setTab] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [confirmDeleteOffer, setConfirmDeleteOffer] = useState(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const offersQuery = useOffers({
    mine: true,
    status: tab || undefined,
    q: debouncedSearch || undefined,
    page,
    per_page: 12,
    sort: 'latest',
  })
  const updateStatus = useUpdateOfferStatus()
  const deleteOffer = useDeleteOffer()

  const offers = offersQuery.data?.data || []
  const meta = offersQuery.data?.meta

  async function handleStatus(offer, status) {
    try {
      await updateStatus.mutateAsync({ id: offer.id, status })
      toast.success(status === 'PUBLISHED' ? t('recruiterOffers.publishedToast') : t('recruiterOffers.updatedToast'))
    } catch {
      toast.error(t('recruiterOffers.updateError'))
    }
  }

  async function confirmDelete() {
    if (!confirmDeleteOffer) return
    try {
      await deleteOffer.mutateAsync(confirmDeleteOffer.id)
      toast.success(t('recruiterOffers.deletedToast'))
      if (offers.length === 1 && page > 1) setPage(page - 1)
      setConfirmDeleteOffer(null)
    } catch {
      toast.error(t('recruiterOffers.deleteError'))
    }
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{t('recruiterOffers.eyebrow')}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t('recruiterOffers.title')}</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {t('recruiterOffers.summary', {
              count: meta?.total ?? offers.length,
              published: offers.filter((offer) => offer.status === 'PUBLISHED').length,
            })}
          </p>
        </div>
        <Link
          to="/recruiter/offers/new"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('recruiterOffers.postOffer')}
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={tab === option.value}
              onClick={() => {
                setTab(option.value)
                setPage(1)
              }}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                tab === option.value
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
              )}
            >
              {t(option.labelKey)}
            </button>
          ))}
        </div>
        <div className="relative lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            aria-label={t('recruiterOffers.searchPlaceholder')}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('recruiterOffers.searchPlaceholder')}
            className="field-input pl-9"
          />
        </div>
      </div>

      <div className="mt-5">
        {offersQuery.isLoading ? (
          <PageLoader />
        ) : offersQuery.isError ? (
          <QueryErrorState onRetry={() => offersQuery.refetch()} />
        ) : offers.length === 0 ? (
          <EmptyState
            icon={Rocket}
            title={!tab && !debouncedSearch ? t('recruiterOffers.emptyTitle') : t('recruiterOffers.emptyFilteredTitle')}
            description={
              !tab && !debouncedSearch
                ? t('recruiterOffers.emptyDesc')
                : t('recruiterOffers.emptyFilteredDesc')
            }
            action={
              <Link
                to="/recruiter/offers/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t('recruiterOffers.postOffer')}
              </Link>
            }
          />
        ) : (
          <>
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50/80">
                    <tr className="text-xs uppercase tracking-wide text-slate-500">
                      <th scope="col" className="px-5 py-3 font-semibold">{t('recruiterOffers.colOffer')}</th>
                      <th scope="col" className="px-4 py-3 font-semibold">{t('recruiterOffers.colType')}</th>
                      <th scope="col" className="px-4 py-3 font-semibold">{t('recruiterOffers.colStatus')}</th>
                      <th scope="col" className="px-4 py-3 font-semibold">{t('recruiterOffers.colApplicants')}</th>
                      <th scope="col" className="px-4 py-3 font-semibold">{t('recruiterOffers.colUpdated')}</th>
                      <th scope="col" className="px-5 py-3 text-right font-semibold">{t('recruiterOffers.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {offers.map((offer) => (
                      <tr key={offer.id} className="hover:bg-slate-50/70">
                        <td className="max-w-xs px-5 py-3.5">
                          <Link
                            to={`/offers/${offer.id}`}
                            className="block truncate font-semibold text-slate-800 hover:text-brand-600"
                          >
                            {offer.title}
                          </Link>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {offer.city?.name || t('common.morocco')} ·{' '}
                            {enumLabel(t, 'contractType', offer.contract_type, offer.contract_type_label) ||
                              enumLabel(t, 'offerType', offer.type, offer.type_label)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            tone={
                              offer.type === 'INTERNSHIP'
                                ? 'bg-accent-50 text-accent-700 ring-accent-200'
                                : 'bg-brand-50 text-brand-700 ring-brand-200'
                            }
                          >
                            {enumLabel(t, 'offerType', offer.type, offer.type_label)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={statusTone[offer.status]}>
                            {statusLabel(t, offer.status, offer.status_label)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Link
                            to={`/recruiter/applications?offer_id=${offer.id}`}
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-600"
                          >
                            <Users className="h-3.5 w-3.5 text-slate-400" />
                            {offer.applications_count ?? 0}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                          {formatDate(offer.updated_at || offer.created_at)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            {offer.status === 'DRAFT' || offer.status === 'CLOSED' ? (
                              <IconButton
                                label={t('recruiterOffers.publish')}
                                tone="emerald"
                                onClick={() => handleStatus(offer, 'PUBLISHED')}
                              >
                                <Rocket className="h-4 w-4" />
                              </IconButton>
                            ) : (
                              <IconButton
                                label={t('recruiterOffers.close')}
                                tone="amber"
                                onClick={() => handleStatus(offer, 'CLOSED')}
                              >
                                <Archive className="h-4 w-4" />
                              </IconButton>
                            )}
                            <Link
                              to={`/offers/${offer.id}`}
                              aria-label={t('recruiterOffers.viewOffer')}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                            >
                              <Eye className="h-4 w-4" />
                            </Link>
                            <Link
                              to={`/recruiter/offers/${offer.id}/edit`}
                              aria-label={t('recruiterOffers.editOffer')}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600"
                            >
                              <Pencil className="h-4 w-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOffer(offer)}
                              aria-label={t('recruiterOffers.deleteOffer')}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {meta ? <Pagination meta={meta} onPageChange={setPage} className="mt-8" /> : null}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteOffer)}
        onClose={() => setConfirmDeleteOffer(null)}
        onConfirm={confirmDelete}
        title={t('common.confirmDelete')}
        description={t('recruiterOffers.deleteConfirm', { title: confirmDeleteOffer?.title || '' })}
        confirmLabel={t('recruiterOffers.deleteOffer')}
        loading={deleteOffer.isPending}
      />
    </div>
  )
}

function IconButton({ label, tone = 'slate', onClick, children }) {
  const tones = {
    emerald: 'hover:bg-emerald-50 hover:text-emerald-600',
    amber: 'hover:bg-amber-50 hover:text-amber-600',
    slate: 'hover:bg-slate-100 hover:text-slate-700',
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn('rounded-lg p-2 text-slate-400 transition', tones[tone])}
    >
      {children}
    </button>
  )
}

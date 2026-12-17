import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Clock3, SlidersHorizontal, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { OfferCard } from '../components/offers/OfferCard'
import { OfferFilters } from '../components/offers/OfferFilters'
import { SavedSearchesPanel } from '../components/offers/SavedSearchesPanel'
import { EmptyState } from '../components/ui/EmptyState'
import { OrganizationLogo } from '../components/ui/OrganizationLogo'
import { Pagination } from '../components/ui/Pagination'
import { useCatalog } from '../hooks/useCatalog'
import { useOffers, useRecommendedOffers } from '../hooks/useOffers'
import { useRecentlyViewedIds } from '../hooks/useRecentlyViewed'
import { useAuthStore } from '../stores/authStore'
import { useFilterStore } from '../stores/filterStore'
import { countActiveFilters } from '../lib/filters'

export function OffersPage({ presetType = '' }) {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const [showFilters, setShowFilters] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: catalog } = useCatalog()
  const filters = useFilterStore((state) => state.filters)
  const setFilters = useFilterStore((state) => state.setFilters)
  const toggleSkill = useFilterStore((state) => state.toggleSkill)
  const resetFilters = useFilterStore((state) => state.resetFilters)
  const offersQuery = useOffers(filters)
  const recentIds = useRecentlyViewedIds()
  const recentQuery = useOffers({ ids: recentIds, per_page: 8, sort: 'latest' }, { enabled: recentIds.length > 0 })
  const isCandidate = user?.role === 'CANDIDATE'
  const recommendedQuery = useRecommendedOffers(
    { type: presetType || (filters.type === 'INTERNSHIP' ? 'INTERNSHIP' : 'INTERNSHIP'), limit: 4 },
    { enabled: isCandidate && (presetType === 'INTERNSHIP' || !filters.type || filters.type === 'INTERNSHIP') },
  )

  useEffect(() => {
    if (presetType) {
      if (filters.type !== presetType) setFilters({ type: presetType })
    } else if (filters.type && !['JOB', 'INTERNSHIP'].includes(filters.type)) {
      setFilters({ type: '' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetType])

  useEffect(() => {
    const q = searchParams.get('q') || ''
    const cityId = searchParams.get('city_id') || ''
    const sectorId = searchParams.get('sector_id') || ''
    const organizationId = searchParams.get('organization_id') || ''

    const hasAnyUrlFilter = Boolean(q || cityId || sectorId || organizationId)
    if (hasAnyUrlFilter) {
      setFilters({
        ...(q ? { q } : {}),
        ...(cityId ? { city_id: cityId } : {}),
        ...(sectorId ? { sector_id: sectorId } : {}),
        organization_id: organizationId,
      })
    } else if (filters.organization_id) {
      setFilters({ organization_id: '' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const isInternship = presetType === 'INTERNSHIP' || filters.type === 'INTERNSHIP'
  const offers = offersQuery.data?.data || []
  const meta = offersQuery.data?.meta
  const activeCount = countActiveFilters(filters)
  const selectedOrg = filters.organization_id
    ? catalog?.organizations?.find((org) => String(org.id) === String(filters.organization_id))
    : null
  const recentOffers = (recentQuery.data?.data || []).slice(0, 4)
  const recommendedOffers = (recommendedQuery.data || []).slice(0, 4)

  function clearOrganizationFilter() {
    setFilters({ organization_id: '' })
    if (searchParams.has('organization_id')) {
      const next = new URLSearchParams(searchParams)
      next.delete('organization_id')
      setSearchParams(next, { replace: true })
    }
  }

  function applySavedSearch(savedFilters) {
    resetFilters()
    setFilters(savedFilters)
  }

  return (
    <div>
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-10">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
            {isInternship ? t('offers.internshipEyebrow') : t('offers.jobEyebrow')}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            {isInternship ? t('offers.internshipTitle') : t('offers.jobTitle')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            {isInternship ? t('offers.internshipDesc') : t('offers.jobDesc')}
          </p>

          {recentOffers.length ? (
            <div className="mt-6">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                <Clock3 className="h-3.5 w-3.5" />
                {t('offers.recentlyViewed')}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {recentOffers.map((offer) => (
                  <Link
                    key={offer.id}
                    to={`/offers/${offer.id}`}
                    className="inline-flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
                  >
                    <OrganizationLogo
                      organization={offer.organization}
                      name={offer.organization?.name}
                      className="h-5 w-5 rounded-md text-[8px]"
                    />
                    <span className="truncate">{offer.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="container-page py-8">
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <div className={showFilters ? '' : 'hidden lg:block'}>
            <div className="space-y-4 lg:sticky lg:top-24">
              <OfferFilters
                catalog={catalog}
                filters={filters}
                setFilters={setFilters}
                toggleSkill={toggleSkill}
                resetFilters={resetFilters}
                isInternship={isInternship}
              />
              <SavedSearchesPanel filters={filters} onApply={applySavedSearch} />
            </div>
          </div>

          <div>
            {isCandidate && isInternship && recommendedOffers.length ? (
              <section className="mb-6">
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-brand-600" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">{t('offers.recommendedTitle')}</h2>
                    <p className="text-xs text-slate-500">{t('offers.recommendedDesc')}</p>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {recommendedOffers.map((offer) => (
                    <OfferCard key={`recommended-${offer.id}`} offer={offer} />
                  ))}
                </div>
              </section>
            ) : null}

            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowFilters((open) => !open)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 lg:hidden"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  {t('offers.filters')}
                  {activeCount > 0 ? (
                    <span className="rounded-full bg-brand-100 px-1.5 text-xs font-bold text-brand-700">
                      {activeCount}
                    </span>
                  ) : null}
                </button>
                <p className="text-sm text-slate-500">
                  {offersQuery.isLoading ? (
                    t('offers.searching')
                  ) : (
                    t('offers.found', { count: meta?.total ?? 0 })
                  )}
                </p>
                {filters.organization_id ? (
                  <button
                    type="button"
                    onClick={clearOrganizationFilter}
                    className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                  >
                    {selectedOrg?.name || t('offerFilters.organization')} ×
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="offer-sort" className="text-sm text-slate-500">
                  {t('offers.sortBy')}
                </label>
                <select
                  id="offer-sort"
                  value={filters.sort}
                  onChange={(event) => setFilters({ sort: event.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm outline-none focus:border-brand-500"
                >
                  <option value="latest">{t('offers.sortLatest')}</option>
                  <option value="oldest">{t('offers.sortOldest')}</option>
                  <option value="title">{t('offers.sortTitle')}</option>
                  <option value="salary_desc">{t('offers.sortSalaryDesc')}</option>
                  <option value="salary_asc">{t('offers.sortSalaryAsc')}</option>
                </select>
              </div>
            </div>

            {offersQuery.isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="card animate-pulse p-5">
                    <div className="h-5 w-24 rounded bg-slate-100" />
                    <div className="mt-4 h-5 w-3/4 rounded bg-slate-100" />
                    <div className="mt-2 h-4 w-1/2 rounded bg-slate-100" />
                    <div className="mt-5 h-16 rounded bg-slate-100" />
                    <div className="mt-5 h-4 w-2/3 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : offersQuery.isError ? (
              <EmptyState
                title={t('offers.loadErrorTitle')}
                description={t('offers.loadErrorDesc')}
                action={
                  <button
                    type="button"
                    onClick={() => offersQuery.refetch()}
                    className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
                  >
                    {t('common.retry')}
                  </button>
                }
              />
            ) : offers.length === 0 ? (
              <EmptyState
                title={t('offers.emptyTitle')}
                description={t('offers.emptyDesc')}
                action={
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
                  >
                    {t('offers.clearFilters')}
                  </button>
                }
              />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  {offers.map((offer) => (
                    <OfferCard key={offer.id} offer={offer} />
                  ))}
                </div>
                <Pagination
                  meta={meta}
                  onPageChange={(page) => setFilters({ page })}
                  className="mt-8"
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SlidersHorizontal } from 'lucide-react'
import { OfferCard } from '../components/offers/OfferCard'
import { OfferFilters } from '../components/offers/OfferFilters'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { useCatalog } from '../hooks/useCatalog'
import { useOffers } from '../hooks/useOffers'
import { useFilterStore } from '../stores/filterStore'
import { countActiveFilters } from '../lib/filters'

export function OffersPage({ presetType = '' }) {
  const [showFilters, setShowFilters] = useState(false)
  const [searchParams] = useSearchParams()
  const { data: catalog } = useCatalog()
  const filters = useFilterStore((state) => state.filters)
  const setFilters = useFilterStore((state) => state.setFilters)
  const toggleSkill = useFilterStore((state) => state.toggleSkill)
  const resetFilters = useFilterStore((state) => state.resetFilters)
  const offersQuery = useOffers(filters)

  useEffect(() => {
    if (presetType && filters.type !== presetType) {
      setFilters({ type: presetType })
    }
  }, [presetType, filters.type, setFilters])

  useEffect(() => {
    const fromUrl = {}
    const q = searchParams.get('q')
    const cityId = searchParams.get('city_id')
    const sectorId = searchParams.get('sector_id')
    const organizationId = searchParams.get('organization_id')

    if (q) fromUrl.q = q
    if (cityId) fromUrl.city_id = cityId
    if (sectorId) fromUrl.sector_id = sectorId
    if (organizationId) fromUrl.organization_id = organizationId

    if (Object.keys(fromUrl).length) setFilters(fromUrl)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const isTraining = presetType === 'TRAINING' || filters.type === 'TRAINING'
  const offers = offersQuery.data?.data || []
  const meta = offersQuery.data?.meta
  const activeCount = countActiveFilters(filters)

  return (
    <div>
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-10">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
            {isTraining ? 'Training programs' : 'Job board'}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            {isTraining ? 'Build the skills that get you hired' : 'Find your next opportunity'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            {isTraining
              ? 'Explore practical training programs, bootcamps and certifications across Morocco.'
              : 'Filter by city, sector, contract and skills to find the role that fits you best.'}
          </p>
        </div>
      </div>

      <div className="container-page py-8">
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <div className={showFilters ? '' : 'hidden lg:block'}>
            <div className="lg:sticky lg:top-24">
              <OfferFilters
                catalog={catalog}
                filters={filters}
                setFilters={setFilters}
                toggleSkill={toggleSkill}
                resetFilters={resetFilters}
              />
            </div>
          </div>

          <div>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowFilters((open) => !open)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 lg:hidden"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  Filters
                  {activeCount > 0 ? (
                    <span className="rounded-full bg-brand-100 px-1.5 text-xs font-bold text-brand-700">
                      {activeCount}
                    </span>
                  ) : null}
                </button>
                <p className="text-sm text-slate-500">
                  {offersQuery.isLoading ? (
                    'Searching…'
                  ) : (
                    <>
                      <span className="font-semibold text-slate-800">{meta?.total ?? 0}</span>{' '}
                      {meta?.total === 1 ? 'opportunity' : 'opportunities'} found
                    </>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="offer-sort" className="text-sm text-slate-500">
                  Sort by
                </label>
                <select
                  id="offer-sort"
                  value={filters.sort}
                  onChange={(event) => setFilters({ sort: event.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm outline-none focus:border-brand-500"
                >
                  <option value="latest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="title">Title A–Z</option>
                  <option value="salary_desc">Salary: high to low</option>
                  <option value="salary_asc">Salary: low to high</option>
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
                title="We couldn't load the offers"
                description="The server may be waking up. Please refresh the page in a moment."
              />
            ) : offers.length === 0 ? (
              <EmptyState
                title="No offers match your filters"
                description="Try broadening your search, removing a filter or exploring another sector."
                action={
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
                  >
                    Clear all filters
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

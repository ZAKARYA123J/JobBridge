import { Link } from 'react-router-dom'
import { Bookmark } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { OfferCard } from '../components/offers/OfferCard'
import { EmptyState } from '../components/ui/EmptyState'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { PageLoader } from '../components/ui/Spinner'
import { Pagination } from '../components/ui/Pagination'
import { useSavedOffers } from '../hooks/useOffers'
import { useState } from 'react'

export function SavedOffersPage() {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const savedQuery = useSavedOffers(page)
  const offers = savedQuery.data?.data || []
  const meta = savedQuery.data?.meta

  return (
    <div className="container-page py-8">
      <DashboardHeader
        eyebrow={t('saved.eyebrow')}
        title={t('saved.title')}
        description={t('saved.description')}
        action={{ to: '/jobs', label: t('saved.findMore') }}
      />

      <div className="mt-6">
        {savedQuery.isLoading ? (
          <PageLoader />
        ) : savedQuery.isError ? (
          <QueryErrorState onRetry={() => savedQuery.refetch()} />
        ) : offers.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title={t('saved.emptyTitle')}
            description={t('saved.emptyDesc')}
            action={
              <Link to="/jobs" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
                {t('saved.explore')}
              </Link>
            }
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {offers.map((offer) => (
                <OfferCard key={offer.id} offer={offer} />
              ))}
            </div>
            {meta && meta.last_page > 1 ? (
              <Pagination meta={meta} onPageChange={setPage} className="mt-8" />
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

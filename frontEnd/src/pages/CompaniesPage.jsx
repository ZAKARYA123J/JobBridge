import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, Building2, ExternalLink, MapPin, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '../components/ui/EmptyState'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { Spinner } from '../components/ui/Spinner'
import { useOrganizations } from '../hooks/useOrganizations'
import { truncate } from '../lib/format'

export function CompaniesPage() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const organizationsQuery = useOrganizations(search)
  const organizations = organizationsQuery.data || []

  return (
    <div>
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-10">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{t('companies.eyebrow')}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            {t('companies.title')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            {t('companies.description')}
          </p>

          <div className="relative mt-6 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              aria-label={t('companies.searchPlaceholder')}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('companies.searchPlaceholder')}
              className="field-input pl-9"
            />
          </div>
        </div>
      </div>

      <div className="container-page py-8">
        {organizationsQuery.isLoading ? (
          <Spinner />
        ) : organizationsQuery.isError ? (
          <QueryErrorState onRetry={() => organizationsQuery.refetch()} />
        ) : organizations.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={t('companies.emptyTitle')}
            description={t('companies.emptyDesc')}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {organizations.map((organization) => (
              <article
                key={organization.id}
                className="card flex h-full flex-col p-6 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-50 to-brand-100 text-sm font-bold text-brand-700 ring-1 ring-brand-200">
                    {organization.logo ? (
                      <img src={organization.logo} alt="" className="h-full w-full object-cover" />
                    ) : (
                      organization.name?.slice(0, 2).toUpperCase()
                    )}
                  </span>
                  <div className="min-w-0">
                    <h2 className="flex items-center gap-1.5 truncate text-base font-semibold text-slate-900">
                      <Link to={`/companies/${organization.id}`} className="truncate hover:text-brand-600">
                        {organization.name}
                      </Link>
                      {organization.verified ? (
                        <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-500" aria-label={t('companies.verified')} />
                      ) : null}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3" />
                      {organization.address || t('common.morocco')}
                    </p>
                  </div>
                </div>

                <p className="mt-4 flex-1 text-sm leading-6 text-slate-500">
                  {organization.description
                    ? truncate(organization.description, 150)
                    : t('companies.noDescription')}
                </p>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                  <Link
                    to={`/jobs?organization_id=${organization.id}`}
                    className="inline-flex items-center rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
                  >
                    {t('companies.openOffers', { count: organization.offers_count ?? 0 })}
                  </Link>
                  {organization.website ? (
                    <a
                      href={organization.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-brand-600"
                    >
                      {t('companies.website')}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

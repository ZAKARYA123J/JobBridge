import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, Bell, BellOff, Building2, CalendarDays, ExternalLink, Globe, Mail, MapPin, Phone, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { OfferCard } from '../components/offers/OfferCard'
import { EmptyState } from '../components/ui/EmptyState'
import { OrganizationLogo } from '../components/ui/OrganizationLogo'
import { PageLoader } from '../components/ui/Spinner'
import { useOrganization, useToggleFollowOrganization } from '../hooks/useOrganizations'
import { useAuthStore } from '../stores/authStore'
import { enumLabel } from '../lib/enums'

export function CompanyDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const user = useAuthStore((state) => state.user)
  const organizationQuery = useOrganization(id)
  const toggleFollow = useToggleFollowOrganization()
  const organization = organizationQuery.data

  if (organizationQuery.isLoading) return <PageLoader />

  if (organizationQuery.isError || !organization) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={Building2}
          title={t('companies.notFoundTitle')}
          description={t('companies.notFoundDesc')}
          action={
            <Link to="/companies" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
              {t('companies.backToCompanies')}
            </Link>
          }
        />
      </div>
    )
  }

  const offers = organization.offers || []
  const jobs = offers.filter((offer) => offer.type === 'JOB')
  const internships = offers.filter((offer) => offer.type === 'INTERNSHIP')
  const canFollow = user && user.role === 'CANDIDATE'

  async function handleFollow() {
    try {
      await toggleFollow.mutateAsync({
        organizationId: organization.id,
        following: Boolean(organization.is_following),
      })
      toast.success(organization.is_following ? t('companies.unfollowSuccess') : t('companies.followSuccess'))
    } catch {
      toast.error(t('companies.followError'))
    }
  }

  return (
    <div>
      <div className="border-b border-slate-200 bg-white">
        <div className="container-page py-8">
          <Link
            to="/companies"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('companies.backToCompanies')}
          </Link>
          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <OrganizationLogo
                organization={organization}
                name={organization.name}
                alt={organization.name}
                className="h-20 w-20 text-xl"
              />
              <div>
                <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {organization.name}
                  {organization.verified ? (
                    <BadgeCheck className="h-6 w-6 text-emerald-500" aria-label={t('companies.verified')} />
                  ) : null}
                </h1>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                  {organization.industry ? <span>{organization.industry}</span> : null}
                  {organization.address || organization.region ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {[organization.address, organization.region].filter(Boolean).join(', ')}
                    </span>
                  ) : null}
                  {organization.company_size ? (
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {enumLabel(t, 'companySize', organization.company_size, organization.company_size)}
                    </span>
                  ) : null}
                  {organization.founded_year ? (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {t('companies.foundedYear', { year: organization.founded_year })}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {t('companies.followers', { count: organization.followers_count ?? 0 })}
                </p>
              </div>
            </div>
            {canFollow ? (
              <button
                type="button"
                onClick={handleFollow}
                disabled={toggleFollow.isPending}
                className={
                  organization.is_following
                    ? 'inline-flex shrink-0 items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-60'
                    : 'inline-flex shrink-0 items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60'
                }
              >
                {organization.is_following ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                {organization.is_following ? t('companies.following') : t('companies.follow')}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="container-page grid gap-6 py-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-8">
          <section className="card p-6">
            <h2 className="text-lg font-semibold text-slate-900">{t('companies.about')}</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">
              {organization.description || t('companies.noDescription')}
            </p>
            {organization.website ? (
              <a
                href={organization.website}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
              >
                <Globe className="h-4 w-4" />
                {t('companies.website')}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </section>

          {offers.length === 0 ? (
            <EmptyState
              icon={Building2}
              title={t('companies.openOpportunities')}
              description={t('companies.noActiveOffers')}
            />
          ) : (
            <>
              {internships.length ? (
                <section>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {t('companies.activeInternships')} ({internships.length})
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {internships.map((offer) => (
                      <OfferCard key={offer.id} offer={offer} />
                    ))}
                  </div>
                </section>
              ) : null}
              {jobs.length ? (
                <section>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {t('companies.activeJobs')} ({jobs.length})
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {jobs.map((offer) => (
                      <OfferCard key={offer.id} offer={offer} />
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          )}
        </div>

        <aside className="space-y-5">
          <section className="card p-6">
            <h2 className="text-base font-semibold text-slate-900">{t('companies.contact')}</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              {organization.email ? (
                <a href={`mailto:${organization.email}`} className="flex items-center gap-2 hover:text-brand-600">
                  <Mail className="h-4 w-4 text-slate-400" />
                  {organization.email}
                </a>
              ) : null}
              {organization.phone ? (
                <a href={`tel:${organization.phone}`} className="flex items-center gap-2 hover:text-brand-600">
                  <Phone className="h-4 w-4 text-slate-400" />
                  {organization.phone}
                </a>
              ) : null}
              {organization.address || organization.region ? (
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  {[organization.address, organization.region].filter(Boolean).join(', ')}
                </p>
              ) : null}
              {!organization.email && !organization.phone && !organization.address && !organization.region ? (
                <p className="text-xs text-slate-500">{t('recruiterApplications.noProfileDetails')}</p>
              ) : null}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  CalendarCheck2,
  Clock3,
  MapPin,
  Search,
  UserRound,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { StatCard } from '../components/dashboard/StatCard'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { PageLoader } from '../components/ui/Spinner'
import { EmptyState } from '../components/ui/EmptyState'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { UserAvatar } from '../components/ui/UserAvatar'
import { useDashboard } from '../hooks/useDashboard'
import { useAuthStore } from '../stores/authStore'
import { formatDate } from '../lib/format'
import { roleLabel } from '../lib/enums'

const pipelineOrder = ['PENDING', 'REVIEWED', 'SHORTLISTED', 'ACCEPTED', 'REJECTED']

export function CandidateDashboardPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const { data, isLoading, isError, refetch } = useDashboard()

  if (isLoading) return <PageLoader />
  if (isError) {
    return (
      <div className="container-page py-8">
        <QueryErrorState onRetry={refetch} />
      </div>
    )
  }

  const stats = data?.stats || {}
  const applications = data?.recent_applications || []
  const savedOffers = data?.saved_offers || []
  const byStatus = data?.applications_by_status || {}

  return (
    <div className="container-page py-8">
      <DashboardHeader
        eyebrow={t('candidateDashboard.eyebrow')}
        title={t('candidateDashboard.title', { name: user?.name?.split(' ')[0] || t('common.there') })}
        description={t('candidateDashboard.description')}
        action={{ to: '/jobs', label: t('candidateDashboard.findJobs') }}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Briefcase}
          label={t('candidateDashboard.statApplications')}
          value={stats.applications ?? 0}
          hint={t('candidateDashboard.statApplicationsHint')}
          to="/applications"
        />
        <StatCard
          icon={Bookmark}
          label={t('candidateDashboard.statSaved')}
          value={stats.saved_offers ?? 0}
          hint={t('candidateDashboard.statSavedHint')}
          tone="emerald"
          to="/saved"
        />
        <StatCard
          icon={Clock3}
          label={t('candidateDashboard.statPending')}
          value={stats.pending_applications ?? 0}
          hint={t('candidateDashboard.statPendingHint')}
          tone="amber"
        />
        <StatCard
          icon={CalendarCheck2}
          label={t('candidateDashboard.statInProgress')}
          value={stats.interviews ?? 0}
          hint={t('candidateDashboard.statInProgressHint')}
          tone="violet"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('candidateDashboard.recentApplications')}</h2>
              <Link
                to="/applications"
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
              >
                {t('candidateDashboard.viewAll')}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {applications.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-slate-500">{t('candidateDashboard.noApplications')}</p>
                <Link
                  to="/jobs"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  <Search className="h-4 w-4" />
                  {t('candidateDashboard.browseJobs')}
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {applications.map((application) => (
                  <li key={application.id}>
                    <Link
                      to={`/offers/${application.offer?.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {application.offer?.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {application.offer?.organization?.name}
                          {application.offer?.city?.name ? ` · ${application.offer.city.name}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <ApplicationStatusBadge status={application.status} label={application.status_label} />
                        <span className="hidden text-xs text-slate-400 sm:block">
                          {formatDate(application.created_at)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-base font-semibold text-slate-900">{t('candidateDashboard.pipeline')}</h2>
            <p className="mt-1 text-sm text-slate-500">{t('candidateDashboard.pipelineDesc')}</p>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pipelineOrder.map((status) => (
                <div key={status} className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
                  <p className="text-xs font-medium capitalize text-slate-500">
                    {t(`statuses.${status}`)}
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{byStatus[status] ?? 0}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <div className="flex items-center gap-3">
              <UserAvatar
                user={user}
                shape="rounded"
                className="h-12 w-12 bg-brand-100 text-sm font-bold text-brand-700"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">{t('candidateDashboard.account')}</dt>
                <dd className="font-medium text-slate-800">{roleLabel(t, user)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">{t('candidateDashboard.memberSince')}</dt>
                <dd className="font-medium text-slate-800">{formatDate(user?.created_at)}</dd>
              </div>
            </dl>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-xs text-brand-800">
              <UserRound className="h-4 w-4 shrink-0" />
              {t('candidateDashboard.keepCv')}
            </div>
          </section>

          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('candidateDashboard.savedOffers')}</h2>
              <Link to="/saved" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                {t('candidateDashboard.viewAll')}
              </Link>
            </div>
            {savedOffers.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
                {t('candidateDashboard.noSaved')}
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {savedOffers.slice(0, 3).map((offer) => (
                  <li key={offer.id}>
                    <Link to={`/offers/${offer.id}`} className="block px-5 py-3.5 transition hover:bg-slate-50">
                      <p className="truncate text-sm font-semibold text-slate-800">{offer.title}</p>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                        <MapPin className="h-3 w-3" />
                        {offer.organization?.name}
                        {offer.city?.name ? ` · ${offer.city.name}` : ''}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {applications.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title={t('candidateDashboard.readyTitle')}
              description={t('candidateDashboard.readyDesc')}
              action={
                <Link to="/jobs" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
                  {t('candidateDashboard.exploreJobs')}
                </Link>
              }
            />
          ) : null}
        </aside>
      </div>
    </div>
  )
}

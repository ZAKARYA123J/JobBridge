import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bell,
  Bookmark,
  Briefcase,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock3,
  MapPin,
  Search,
  Sparkles,
  UserRound,
  Eye,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { StatCard } from '../components/dashboard/StatCard'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { OfferCard } from '../components/offers/OfferCard'
import { PageLoader } from '../components/ui/Spinner'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { UserAvatar } from '../components/ui/UserAvatar'
import { useDashboard } from '../hooks/useDashboard'
import { useAuthStore } from '../stores/authStore'
import { formatDate, formatDateTime } from '../lib/format'
import { roleLabel } from '../lib/enums'

const pipelineOrder = [
  'PENDING',
  'REVIEWED',
  'SHORTLISTED',
  'INTERVIEW_SCHEDULED',
  'OFFER_SENT',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
]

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
  const recommended = data?.recommended_internships || []
  const recentOpportunities = data?.recent_opportunities || []
  const upcomingInterviews = data?.upcoming_interviews || []
  const timeline = data?.activity_timeline || []
  const notifications = data?.recent_notifications || []
  const completion = data?.profile_completion || { percentage: stats.profile_completion ?? 0, missing: stats.missing_profile_fields || [] }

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
          icon={Clock3}
          label={t('candidateDashboard.statPending')}
          value={stats.pending_applications ?? 0}
          hint={t('candidateDashboard.statPendingHint')}
          tone="amber"
        />
        <StatCard
          icon={Eye}
          label={t('candidateDashboard.statReview')}
          value={stats.under_review_applications ?? 0}
          hint={t('candidateDashboard.statReviewHint')}
          tone="sky"
        />
        <StatCard
          icon={CheckCircle2}
          label={t('candidateDashboard.statShortlisted')}
          value={stats.shortlisted_applications ?? 0}
          hint={t('candidateDashboard.statShortlistedHint')}
          tone="violet"
          to="/applications"
        />
        <StatCard
          icon={CalendarCheck2}
          label={t('candidateDashboard.statInterviews')}
          value={stats.upcoming_interviews ?? 0}
          hint={t('candidateDashboard.statInterviewsHint')}
          tone="violet"
          to="/interviews"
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
          icon={CheckCircle2}
          label={t('candidateDashboard.statAccepted')}
          value={stats.accepted_applications ?? 0}
          hint={t('candidateDashboard.statAcceptedHint')}
          tone="emerald"
        />
        <StatCard
          icon={UserRound}
          label={t('candidateDashboard.profileCompletion')}
          value={`${completion.percentage ?? 0}%`}
          hint={t('candidateDashboard.profileCompletionDesc')}
          to="/profile"
        />
      </div>

      {completion.missing?.length ? (
        <section className="card mt-6 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">{t('candidateDashboard.profileCompletion')}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{t('candidateDashboard.profileCompletionDesc')}</p>
            </div>
            <Link to="/profile" className="rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700">
              {t('candidateDashboard.completeProfile')}
            </Link>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${completion.percentage}%` }} />
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold text-slate-600">{t('candidateDashboard.missing')}</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {completion.missing.slice(0, 8).map((field) => (
                <li key={field} className="rounded-full bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
                  {t(`profile.missing.${field}`, { defaultValue: field.replaceAll('_', ' ') })}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {recommended.length ? (
            <section>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                    <Sparkles className="h-4 w-4 text-brand-600" />
                    {t('candidateDashboard.recommended')}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">{t('candidateDashboard.recommendedDesc')}</p>
                </div>
                <Link to="/internships" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
                  {t('candidateDashboard.viewAll')} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {recommended.slice(0, 4).map((offer) => (
                  <OfferCard key={offer.id} offer={offer} />
                ))}
              </div>
            </section>
          ) : null}

          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('candidateDashboard.recentApplications')}</h2>
              <Link to="/applications" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                {t('candidateDashboard.viewAll')} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {applications.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-slate-500">{t('candidateDashboard.noApplications')}</p>
                <Link to="/jobs" className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
                  <Search className="h-4 w-4" /> {t('candidateDashboard.browseJobs')}
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {applications.map((application) => (
                  <li key={application.id}>
                    <Link to={`/offers/${application.offer?.id}`} className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{application.offer?.title}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {application.offer?.organization?.name}
                          {application.offer?.city?.name ? ` · ${application.offer.city.name}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <ApplicationStatusBadge status={application.status} label={application.status_label} />
                        <span className="hidden text-xs text-slate-400 sm:block">{formatDate(application.created_at)}</span>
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
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {pipelineOrder.map((status) => (
                <div key={status} className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
                  <p className="text-xs font-medium text-slate-500">{t(`statuses.${status}`)}</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{byStatus[status] ?? 0}</p>
                </div>
              ))}
            </div>
          </section>

          {recentOpportunities.length ? (
            <section>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{t('candidateDashboard.recentOpportunities')}</h2>
                  <p className="mt-0.5 text-xs text-slate-500">{t('candidateDashboard.recentOpportunitiesDesc')}</p>
                </div>
                <Link to="/jobs" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
                  {t('candidateDashboard.viewAll')} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {recentOpportunities.slice(0, 4).map((offer) => (
                  <OfferCard key={offer.id} offer={offer} />
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <div className="flex items-center gap-3">
              <UserAvatar user={user} shape="rounded" className="h-12 w-12 bg-brand-100 text-sm font-bold text-brand-700" />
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
              <h2 className="text-base font-semibold text-slate-900">{t('candidateDashboard.upcomingInterviews')}</h2>
              <Link to="/interviews" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                {t('candidateDashboard.viewAll')}
              </Link>
            </div>
            {upcomingInterviews.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{t('candidateDashboard.noInterviews')}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingInterviews.map((interview) => (
                  <li key={interview.id} className="px-5 py-3.5">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                      <CalendarClock className="h-4 w-4 text-brand-600" />
                      {formatDateTime(interview.scheduled_at)}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">{interview.application?.offer?.title}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('candidateDashboard.timeline')}</h2>
            </div>
            {timeline.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{t('candidateDashboard.noTimeline')}</p>
            ) : (
              <ol className="space-y-3 px-5 py-4">
                {timeline.slice(0, 5).map((entry) => (
                  <li key={entry.id} className="border-l-2 border-brand-200 pl-3 text-xs">
                    <p className="font-semibold text-slate-800">{entry.application?.offer?.title}</p>
                    <p className="mt-0.5 text-slate-500">
                      {t(`statuses.${entry.to_status}`, { defaultValue: entry.to_status_label })}
                      {' · '}
                      {formatDate(entry.created_at)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="flex items-center gap-1.5 text-base font-semibold text-slate-900">
                <Bell className="h-4 w-4 text-brand-600" />
                {t('candidateDashboard.notifications')}
              </h2>
              <Link to="/notifications" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                {t('candidateDashboard.viewAll')}
              </Link>
            </div>
            {notifications.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{t('candidateDashboard.noNotifications')}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.slice(0, 4).map((notification) => (
                  <li key={notification.id} className="px-5 py-3">
                    <p className="text-xs font-semibold text-slate-800">{notification.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{notification.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('candidateDashboard.savedOffers')}</h2>
              <Link to="/saved" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                {t('candidateDashboard.viewAll')}
              </Link>
            </div>
            {savedOffers.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">{t('candidateDashboard.noSaved')}</div>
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
        </aside>
      </div>
    </div>
  )
}

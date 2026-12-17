import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarClock,
  Clock3,
  FileText,
  GraduationCap,
  Plus,
  Send,
  Star,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { StatCard } from '../components/dashboard/StatCard'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { Badge } from '../components/ui/Badge'
import { OrganizationLogo } from '../components/ui/OrganizationLogo'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { PageLoader } from '../components/ui/Spinner'
import { UserAvatar } from '../components/ui/UserAvatar'
import { useDashboard } from '../hooks/useDashboard'
import { useAuthStore } from '../stores/authStore'
import { formatDate, formatDateTime, statusTone } from '../lib/format'
import { enumLabel, statusLabel } from '../lib/enums'

export function RecruiterDashboardPage() {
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
  const recentApplications = data?.recent_applications || []
  const recentOffers = data?.recent_offers || []
  const organizations = user?.organizations || []
  const upcomingInterviews = data?.upcoming_interviews || []
  const byStatus = data?.applications_by_status || {}

  return (
    <div className="container-page py-8">
      <DashboardHeader
        eyebrow={t('recruiterDashboard.eyebrow')}
        title={t('recruiterDashboard.title', { name: user?.name?.split(' ')[0] || t('common.there') })}
        description={t('recruiterDashboard.description')}
        action={{ to: '/recruiter/offers/new', label: t('recruiterDashboard.postOffer') }}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Briefcase}
          label={t('recruiterDashboard.statJobs')}
          value={stats.active_job_offers ?? 0}
          hint={t('recruiterDashboard.statJobsHint')}
          to="/recruiter/offers"
        />
        <StatCard
          icon={GraduationCap}
          label={t('recruiterDashboard.statInternships')}
          value={stats.active_internship_offers ?? 0}
          hint={t('recruiterDashboard.statInternshipsHint')}
          tone="sky"
          to="/recruiter/offers"
        />
        <StatCard
          icon={FileText}
          label={t('recruiterDashboard.statApplications')}
          value={stats.applications ?? 0}
          hint={t('recruiterDashboard.statApplicationsHint')}
          tone="emerald"
          to="/recruiter/applications"
        />
        <StatCard
          icon={Clock3}
          label={t('recruiterDashboard.statAwaitingReview')}
          value={stats.awaiting_review ?? stats.pending_applications ?? 0}
          hint={t('recruiterDashboard.statPendingHint')}
          tone="amber"
          to="/recruiter/applications"
        />
        <StatCard
          icon={Star}
          label={t('recruiterDashboard.statShortlisted')}
          value={stats.shortlisted_candidates ?? 0}
          hint={t('recruiterDashboard.statShortlistedHint')}
          tone="violet"
          to="/recruiter/applications"
        />
        <StatCard
          icon={CalendarClock}
          label={t('recruiterDashboard.statUpcomingInterviews')}
          value={stats.upcoming_interviews ?? 0}
          hint={t('recruiterDashboard.statUpcomingInterviewsHint')}
          tone="violet"
          to="/interviews"
        />
        <StatCard
          icon={FileText}
          label={t('recruiterDashboard.statDrafts')}
          value={stats.draft_offers ?? 0}
          hint={t('recruiterDashboard.statDraftsHint')}
          tone="amber"
          to="/recruiter/offers"
        />
        <StatCard
          icon={Building2}
          label={t('recruiterDashboard.statOrganizations')}
          value={stats.organizations ?? 0}
          hint={t('recruiterDashboard.statOrganizationsHint')}
          tone="violet"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="text-base font-semibold text-slate-900">{t('recruiterDashboard.performance')}</h2>
            <p className="mt-1 text-sm text-slate-500">{t('recruiterDashboard.performanceDesc')}</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {['PENDING', 'REVIEWED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'OFFER_SENT', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'].map((status) => (
                <div key={status} className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
                  <p className="text-xs font-medium text-slate-500">{t(`statuses.${status}`)}</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{byStatus[status] ?? 0}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('recruiterDashboard.recentApplications')}</h2>
              <Link to="/recruiter/applications" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                {t('recruiterDashboard.viewAll')} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {recentApplications.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">{t('recruiterDashboard.noApplications')}</div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentApplications.map((application) => (
                  <li key={application.id} className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar user={application.user} name={t('recruiterDashboard.candidate')} shape="rounded" className="h-9 w-9 bg-slate-100 text-xs font-bold text-slate-600" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{application.user?.name || t('recruiterDashboard.candidate')}</p>
                        <p className="truncate text-xs text-slate-500">{application.offer?.title}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <ApplicationStatusBadge status={application.status} label={application.status_label} />
                      <span className="hidden text-xs text-slate-400 sm:block">{formatDate(application.created_at)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('recruiterDashboard.latestOffers')}</h2>
              <Link to="/recruiter/offers" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                {t('recruiterDashboard.manageOffers')} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {recentOffers.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-slate-500">{t('recruiterDashboard.noOffers')}</p>
                <Link to="/recruiter/offers/new" className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
                  <Plus className="h-4 w-4" /> {t('recruiterDashboard.createFirst')}
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentOffers.map((offer) => (
                  <li key={offer.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0">
                      <Link to={`/offers/${offer.id}`} className="truncate text-sm font-semibold text-slate-800 hover:text-brand-600">{offer.title}</Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {offer.city?.name || t('common.morocco')} · {enumLabel(t, 'offerType', offer.type, offer.type_label)}
                      </p>
                    </div>
                    <Badge tone={statusTone[offer.status]}>{statusLabel(t, offer.status, offer.status_label)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('recruiterDashboard.upcomingInterviews')}</h2>
              <Link to="/interviews" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                {t('recruiterDashboard.viewAll')}
              </Link>
            </div>
            {upcomingInterviews.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{t('recruiterDashboard.noInterviews')}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingInterviews.map((interview) => (
                  <li key={interview.id} className="px-5 py-3.5">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                      <CalendarClock className="h-4 w-4 text-brand-600" />
                      {formatDateTime(interview.scheduled_at)}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {interview.application?.user?.name} · {interview.application?.offer?.title}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Building2 className="h-4 w-4 text-brand-600" />
              {t('recruiterDashboard.yourOrganizations')}
            </h2>
            {organizations.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">{t('recruiterDashboard.noOrganizations')}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {organizations.map((organization) => (
                  <li key={organization.id} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5">
                    <OrganizationLogo organization={organization} name={organization.name} className="h-9 w-9 text-xs" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{organization.name}</p>
                      <p className="text-xs text-slate-500">{t('recruiterDashboard.offersCount', { count: organization.offers_count ?? 0 })}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-base font-semibold text-slate-900">{t('recruiterDashboard.checklist')}</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <ChecklistItem icon={Plus} text={t('recruiterDashboard.check1')} />
              <ChecklistItem icon={Send} text={t('recruiterDashboard.check2')} />
              <ChecklistItem icon={Users} text={t('recruiterDashboard.check3')} />
              <ChecklistItem icon={Briefcase} text={t('recruiterDashboard.check4')} />
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}

function ChecklistItem({ icon: Icon, text }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-600">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="text-slate-600">{text}</span>
    </li>
  )
}

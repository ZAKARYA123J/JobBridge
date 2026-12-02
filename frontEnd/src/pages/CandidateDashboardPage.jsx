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
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { StatCard } from '../components/dashboard/StatCard'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { PageLoader } from '../components/ui/Spinner'
import { EmptyState } from '../components/ui/EmptyState'
import { useDashboard } from '../hooks/useDashboard'
import { useAuthStore } from '../stores/authStore'
import { formatDate, initials } from '../lib/format'

const pipelineOrder = ['PENDING', 'REVIEWED', 'SHORTLISTED', 'ACCEPTED', 'REJECTED']

export function CandidateDashboardPage() {
  const user = useAuthStore((state) => state.user)
  const { data, isLoading } = useDashboard()

  if (isLoading) return <PageLoader />

  const stats = data?.stats || {}
  const applications = data?.recent_applications || []
  const savedOffers = data?.saved_offers || []
  const byStatus = data?.applications_by_status || {}

  return (
    <div className="container-page py-8">
      <DashboardHeader
        eyebrow="Candidate space"
        title={`Hello, ${user?.name?.split(' ')[0] || 'there'} 👋`}
        description="Here's what's happening with your job search."
        action={{ to: '/jobs', label: 'Find jobs' }}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Briefcase}
          label="Applications"
          value={stats.applications ?? 0}
          hint="Total sent"
          to="/applications"
        />
        <StatCard
          icon={Bookmark}
          label="Saved offers"
          value={stats.saved_offers ?? 0}
          hint="Your shortlist"
          tone="emerald"
          to="/saved"
        />
        <StatCard
          icon={Clock3}
          label="Pending"
          value={stats.pending_applications ?? 0}
          hint="Awaiting review"
          tone="amber"
        />
        <StatCard
          icon={CalendarCheck2}
          label="In progress"
          value={stats.interviews ?? 0}
          hint="Shortlisted or accepted"
          tone="violet"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Recent applications</h2>
              <Link
                to="/applications"
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {applications.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-slate-500">You haven&apos;t applied to any offers yet.</p>
                <Link
                  to="/jobs"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  <Search className="h-4 w-4" />
                  Browse jobs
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
            <h2 className="text-base font-semibold text-slate-900">Application pipeline</h2>
            <p className="mt-1 text-sm text-slate-500">A snapshot of every stage across your applications.</p>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pipelineOrder.map((status) => (
                <div key={status} className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
                  <p className="text-xs font-medium capitalize text-slate-500">{status.toLowerCase()}</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{byStatus[status] ?? 0}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 text-sm font-bold text-brand-700">
                {initials(user?.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Account</dt>
                <dd className="font-medium text-slate-800">{user?.role_label || user?.role}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Member since</dt>
                <dd className="font-medium text-slate-800">{formatDate(user?.created_at)}</dd>
              </div>
            </dl>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-xs text-brand-800">
              <UserRound className="h-4 w-4 shrink-0" />
              Keep your CV up to date to stand out.
            </div>
          </section>

          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Saved offers</h2>
              <Link to="/saved" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                View all
              </Link>
            </div>
            {savedOffers.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
                Save offers you like to find them here.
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
              title="Ready to start?"
              description="Browse live opportunities and send your first application."
              action={
                <Link to="/jobs" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
                  Explore jobs
                </Link>
              }
            />
          ) : null}
        </aside>
      </div>
    </div>
  )
}

import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Briefcase,
  Building2,
  Clock3,
  FileText,
  Plus,
  Send,
  Users,
} from 'lucide-react'
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { StatCard } from '../components/dashboard/StatCard'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { Badge } from '../components/ui/Badge'
import { PageLoader } from '../components/ui/Spinner'
import { useDashboard } from '../hooks/useDashboard'
import { useAuthStore } from '../stores/authStore'
import { formatDate, initials, statusTone } from '../lib/format'

export function RecruiterDashboardPage() {
  const user = useAuthStore((state) => state.user)
  const { data, isLoading } = useDashboard()

  if (isLoading) return <PageLoader />

  const stats = data?.stats || {}
  const recentApplications = data?.recent_applications || []
  const recentOffers = data?.recent_offers || []
  const organizations = user?.organizations || []

  return (
    <div className="container-page py-8">
      <DashboardHeader
        eyebrow="Recruiter space"
        title={`Welcome back, ${user?.name?.split(' ')[0] || 'there'}`}
        description="Manage your offers and keep your hiring pipeline moving."
        action={{ to: '/recruiter/offers/new', label: 'Post an offer' }}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Briefcase}
          label="Published offers"
          value={stats.published_offers ?? 0}
          hint={`${stats.offers ?? 0} offers in total`}
          to="/recruiter/offers"
        />
        <StatCard
          icon={FileText}
          label="Applications"
          value={stats.applications ?? 0}
          hint="Across your offers"
          tone="emerald"
          to="/recruiter/applications"
        />
        <StatCard
          icon={Clock3}
          label="Pending review"
          value={stats.pending_applications ?? 0}
          hint="New applications to review"
          tone="amber"
        />
        <StatCard
          icon={Building2}
          label="Organizations"
          value={stats.organizations ?? 0}
          hint="You manage"
          tone="violet"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Recent applications</h2>
              <Link
                to="/recruiter/applications"
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {recentApplications.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                No applications yet. Publish an offer to start receiving candidates.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentApplications.map((application) => (
                  <li
                    key={application.id}
                    className="flex items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">
                        {initials(application.user?.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {application.user?.name || 'Candidate'}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {application.offer?.title}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <ApplicationStatusBadge status={application.status} label={application.status_label} />
                      <span className="hidden text-xs text-slate-400 sm:block">
                        {formatDate(application.created_at)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Your latest offers</h2>
              <Link
                to="/recruiter/offers"
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
              >
                Manage offers
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {recentOffers.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-slate-500">You haven&apos;t created an offer yet.</p>
                <Link
                  to="/recruiter/offers/new"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Create your first offer
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentOffers.map((offer) => (
                  <li key={offer.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0">
                      <Link
                        to={`/offers/${offer.id}`}
                        className="truncate text-sm font-semibold text-slate-800 hover:text-brand-600"
                      >
                        {offer.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {offer.city?.name || 'Morocco'} · {offer.type_label}
                      </p>
                    </div>
                    <Badge tone={statusTone[offer.status]}>{offer.status_label}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Building2 className="h-4 w-4 text-brand-600" />
              Your organizations
            </h2>
            {organizations.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No organization linked to this account yet. Contact support to set one up.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {organizations.map((organization) => (
                  <li
                    key={organization.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">
                      {organization.name?.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{organization.name}</p>
                      <p className="text-xs text-slate-500">
                        {organization.offers_count ?? 0} offers
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-base font-semibold text-slate-900">Hiring checklist</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <ChecklistItem icon={Plus} text="Post a clear offer with salary range" />
              <ChecklistItem icon={Send} text="Review new applications within 48h" />
              <ChecklistItem icon={Users} text="Shortlist and message your top candidates" />
              <ChecklistItem icon={Briefcase} text="Close the offer once the role is filled" />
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

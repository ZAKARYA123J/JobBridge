import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Briefcase,
  Building2,
  FileText,
  ShieldCheck,
  UserCog,
  UserRound,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BarChart } from '../components/dashboard/BarChart'
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { DonutChart } from '../components/dashboard/DonutChart'
import { LineChart } from '../components/dashboard/LineChart'
import { StatCard } from '../components/dashboard/StatCard'
import { Badge } from '../components/ui/Badge'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { PageLoader } from '../components/ui/Spinner'
import { UserAvatar } from '../components/ui/UserAvatar'
import { useAdminDashboard } from '../hooks/useAdmin'
import { useAuthStore } from '../stores/authStore'
import { formatDate, formatMonth, formatNumber } from '../lib/format'
import { roleLabel, statusLabel } from '../lib/enums'

const roleTone = {
  ADMIN: 'bg-violet-50 text-violet-700 ring-violet-200',
  RECRUITER: 'bg-brand-50 text-brand-700 ring-brand-200',
  CANDIDATE: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
}

const offerStatusColors = {
  DRAFT: '#94a3b8',
  PUBLISHED: '#10b981',
  CLOSED: '#f59e0b',
  ARCHIVED: '#64748b',
}

const applicationStatusColors = {
  PENDING: '#f59e0b',
  REVIEWED: '#0ea5e9',
  SHORTLISTED: '#8b5cf6',
  ACCEPTED: '#10b981',
  REJECTED: '#f43f5e',
}

export function AdminDashboardPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const { data, isLoading, isError, refetch } = useAdminDashboard()

  if (isLoading) return <PageLoader />
  if (isError) {
    return (
      <div className="container-page py-8">
        <QueryErrorState onRetry={refetch} />
      </div>
    )
  }

  const users = data?.users || {}
  const offers = data?.offers || {}
  const applications = data?.applications || {}
  const recentUsers = data?.recent_users || []

  const signups = (data?.signups || []).map((entry) => ({
    label: formatMonth(entry.month),
    value: entry.count ?? 0,
  }))

  const usersByRole = [
    {
      key: 'CANDIDATE',
      label: t('enums.role.CANDIDATE'),
      value: users.candidates ?? 0,
      color: '#10b981',
    },
    {
      key: 'RECRUITER',
      label: t('enums.role.RECRUITER'),
      value: users.recruiters ?? 0,
      color: '#2447f0',
    },
    {
      key: 'ADMIN',
      label: t('enums.role.ADMIN'),
      value: users.admins ?? 0,
      color: '#8b5cf6',
    },
  ]

  const offersByStatus = (offers.by_status || []).map((entry) => ({
    key: entry.status,
    label: statusLabel(t, entry.status, entry.label),
    value: entry.count ?? 0,
    color: offerStatusColors[entry.status] || '#94a3b8',
  }))

  const applicationsByStatus = (applications.by_status || []).map((entry) => ({
    key: entry.status,
    label: statusLabel(t, entry.status, entry.label),
    value: entry.count ?? 0,
    color: applicationStatusColors[entry.status] || '#94a3b8',
  }))

  return (
    <div className="container-page py-8">
      <DashboardHeader
        eyebrow={t('adminDashboard.eyebrow')}
        title={t('adminDashboard.title', { name: user?.name?.split(' ')[0] || t('common.there') })}
        description={t('adminDashboard.description')}
        action={{ to: '/admin/users', label: t('adminDashboard.manageUsers') }}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Users}
          label={t('adminDashboard.statUsers')}
          value={formatNumber(users.total ?? 0)}
          hint={t('adminDashboard.statUsersHint')}
          to="/admin/users"
        />
        <StatCard
          icon={UserRound}
          label={t('adminDashboard.statCandidates')}
          value={formatNumber(users.candidates ?? 0)}
          hint={t('adminDashboard.statCandidatesHint')}
          tone="emerald"
          to="/admin/users?role=CANDIDATE"
        />
        <StatCard
          icon={Briefcase}
          label={t('adminDashboard.statRecruiters')}
          value={formatNumber(users.recruiters ?? 0)}
          hint={t('adminDashboard.statRecruitersHint')}
          tone="sky"
          to="/admin/users?role=RECRUITER"
        />
        <StatCard
          icon={ShieldCheck}
          label={t('adminDashboard.statAdmins')}
          value={formatNumber(users.admins ?? 0)}
          hint={t('adminDashboard.statAdminsHint')}
          tone="violet"
          to="/admin/users?role=ADMIN"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <section className="card p-5 xl:col-span-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('adminDashboard.signups')}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{t('adminDashboard.signupsDesc')}</p>
          </div>
          <div className="mt-4">
            <LineChart data={signups} label={t('adminDashboard.signups')} />
          </div>
        </section>

        <section className="card p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('adminDashboard.usersByRole')}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{t('adminDashboard.usersByRoleDesc')}</p>
          </div>
          <div className="mt-5">
            <DonutChart
              data={usersByRole}
              totalLabel={t('adminDashboard.chartTotal')}
              label={t('adminDashboard.usersByRole')}
            />
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="card p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('adminDashboard.offersByStatus')}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{t('adminDashboard.offersByStatusDesc')}</p>
          </div>
          <div className="mt-4">
            <BarChart data={offersByStatus} />
          </div>
        </section>

        <section className="card p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('adminDashboard.applicationsByStatus')}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{t('adminDashboard.applicationsByStatusDesc')}</p>
          </div>
          <div className="mt-4">
            <BarChart data={applicationsByStatus} />
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{t('adminDashboard.recentUsers')}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{t('adminDashboard.recentUsersDesc')}</p>
            </div>
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
            >
              {t('adminDashboard.viewAll')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentUsers.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              {t('adminDashboard.noUsers')}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentUsers.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar
                      user={member}
                      shape="rounded"
                      className="h-9 w-9 bg-slate-100 text-xs font-bold text-slate-600"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{member.name}</p>
                      <p className="truncate text-xs text-slate-500">{member.email}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge tone={roleTone[member.role]}>
                      {roleLabel(t, member)}
                    </Badge>
                    <span className="hidden text-xs text-slate-400 sm:block">
                      {formatDate(member.created_at)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-6">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <UserCog className="h-4 w-4 text-brand-600" />
              {t('adminDashboard.activity')}
            </h2>
            <div className="mt-4 space-y-3">
              <ActivityRow
                icon={FileText}
                label={t('adminDashboard.offers')}
                value={offers.total ?? 0}
                hint={t('adminDashboard.offersHint', {
                  published: offers.published ?? 0,
                  draft: offers.draft ?? 0,
                })}
              />
              <ActivityRow
                icon={UserRound}
                label={t('adminDashboard.applications')}
                value={applications.total ?? 0}
                hint={t('adminDashboard.applicationsHint', { pending: applications.pending ?? 0 })}
              />
              <ActivityRow
                icon={Building2}
                label={t('adminDashboard.organizations')}
                value={data?.organizations ?? 0}
                hint={t('adminDashboard.organizationsHint')}
              />
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-base font-semibold text-slate-900">{t('adminDashboard.shortcuts')}</h2>
            <div className="mt-3 space-y-2">
              <Shortcut to="/admin/users" icon={Users} label={t('adminDashboard.allUsers')} />
              <Shortcut to="/admin/users?role=RECRUITER" icon={Briefcase} label={t('adminDashboard.recruiterAccounts')} />
              <Shortcut to="/admin/users?role=ADMIN" icon={ShieldCheck} label={t('adminDashboard.adminAccounts')} />
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

function ActivityRow({ icon: Icon, label, value, hint }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 px-3.5 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-800">
          {label} <span className="text-slate-400">·</span> {formatNumber(value)}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
      </div>
    </div>
  )
}

function Shortcut({ to, icon: Icon, label }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
    >
      <Icon className="h-4 w-4 text-slate-400" />
      {label}
      <ArrowRight className="ml-auto h-3.5 w-3.5 text-slate-300" />
    </Link>
  )
}

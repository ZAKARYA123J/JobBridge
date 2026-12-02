import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, ExternalLink, FileText, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { EmptyState } from '../components/ui/EmptyState'
import { PageLoader } from '../components/ui/Spinner'
import { Pagination } from '../components/ui/Pagination'
import {
  downloadApplicationCv,
  useApplications,
  useWithdrawApplication,
} from '../hooks/useApplications'
import { cn, formatDate, initials } from '../lib/format'

const statuses = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'REVIEWED', label: 'Reviewed' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REJECTED', label: 'Rejected' },
]

export function MyApplicationsPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const applicationsQuery = useApplications({ status, page })
  const withdraw = useWithdrawApplication()
  const [downloadingId, setDownloadingId] = useState(null)

  const applications = applicationsQuery.data?.data || []
  const meta = applicationsQuery.data?.meta

  async function handleDownload(application) {
    setDownloadingId(application.id)
    try {
      await downloadApplicationCv(application)
    } catch {
      toast.error('Could not download this CV.')
    } finally {
      setDownloadingId(null)
    }
  }

  async function handleWithdraw(application) {
    if (!window.confirm('Withdraw this application? This cannot be undone.')) return
    try {
      await withdraw.mutateAsync(application.id)
      toast.success('Application withdrawn.')
    } catch {
      toast.error('Could not withdraw this application.')
    }
  }

  return (
    <div className="container-page py-8">
      <DashboardHeader
        eyebrow="Candidate space"
        title="My applications"
        description="Track every application and its current status."
        action={{ to: '/jobs', label: 'Find more jobs' }}
      />

      <div className="mt-6 flex flex-wrap gap-1.5">
        {statuses.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => {
              setStatus(option.value)
              setPage(1)
            }}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
              status === option.value
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {applicationsQuery.isLoading ? (
          <PageLoader />
        ) : applications.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={status ? 'No applications with this status' : 'No applications yet'}
            description={
              status
                ? 'Try another status filter to see more of your applications.'
                : 'When you apply to an offer, it will show up here with its status.'
            }
            action={
              <Link to="/jobs" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
                Browse jobs
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {applications.map((application) => (
              <article key={application.id} className="card p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-sm font-bold text-brand-700">
                      {initials(application.offer?.organization?.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/offers/${application.offer?.id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-brand-600"
                        >
                          {application.offer?.title}
                        </Link>
                        <ApplicationStatusBadge
                          status={application.status}
                          label={application.status_label}
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {application.offer?.organization?.name}
                        {application.offer?.city?.name ? ` · ${application.offer.city.name}` : ''}
                        {application.offer?.contract_type_label
                          ? ` · ${application.offer.contract_type_label}`
                          : ''}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">
                        Applied on {formatDate(application.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Link
                      to={`/offers/${application.offer?.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      View offer
                    </Link>
                    {application.cv_url ? (
                      <button
                        type="button"
                        onClick={() => handleDownload(application)}
                        disabled={downloadingId === application.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadingId === application.id ? 'Preparing…' : 'My CV'}
                      </button>
                    ) : null}
                    {application.status !== 'ACCEPTED' && application.status !== 'REJECTED' ? (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(application)}
                        disabled={withdraw.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Withdraw
                      </button>
                    ) : null}
                  </div>
                </div>

                {application.cover_letter ? (
                  <details className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
                    <summary className="cursor-pointer text-xs font-semibold text-slate-600">
                      Your cover letter
                    </summary>
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                      {application.cover_letter}
                    </p>
                  </details>
                ) : null}
              </article>
            ))}
          </div>
        )}

        {meta ? (
          <Pagination
            meta={meta}
            onPageChange={setPage}
            className="mt-8"
          />
        ) : null}
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Mail, MessageSquare, UserRound, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { EmptyState } from '../components/ui/EmptyState'
import { PageLoader } from '../components/ui/Spinner'
import { Pagination } from '../components/ui/Pagination'
import {
  downloadApplicationCv,
  useApplications,
  useUpdateApplicationStatus,
} from '../hooks/useApplications'
import { useStartConversation } from '../hooks/useChat'
import { useUiStore } from '../stores/uiStore'
import { cn, formatDate, initials } from '../lib/format'

const statuses = ['', 'PENDING', 'REVIEWED', 'SHORTLISTED', 'ACCEPTED', 'REJECTED']

export function RecruiterApplicationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const offerId = searchParams.get('offer_id') || ''
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const applicationsQuery = useApplications({ offer_id: offerId, status, page })
  const updateStatus = useUpdateApplicationStatus()
  const startConversation = useStartConversation()
  const openChat = useUiStore((state) => state.openChat)
  const [downloadingId, setDownloadingId] = useState(null)

  const applications = applicationsQuery.data?.data || []
  const meta = applicationsQuery.data?.meta
  const filteredOffer = applications[0]?.offer

  async function handleStatus(application, newStatus) {
    try {
      await updateStatus.mutateAsync({ id: application.id, status: newStatus })
      toast.success('Application status updated.')
    } catch {
      toast.error('Could not update this application.')
    }
  }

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

  async function handleMessage(application) {
    try {
      const conversation = await startConversation.mutateAsync({
        participantId: application.user.id,
        offerId: application.offer?.id,
      })
      openChat(conversation.id)
    } catch {
      toast.error('Could not start a conversation with this candidate.')
    }
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Recruiter space</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Applications
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {meta ? `${meta.total} application${meta.total === 1 ? '' : 's'}` : 'Review candidates'}
            {offerId && filteredOffer ? ` for “${filteredOffer.title}”` : ''}
          </p>
        </div>
        <Link
          to="/recruiter/offers"
          className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          View my offers
        </Link>
      </div>

      {offerId ? (
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700">
          <span>Filtered by offer #{offerId}</span>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="rounded-full p-0.5 hover:bg-brand-100"
            aria-label="Clear offer filter"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-1.5">
        {statuses.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => {
              setStatus(option)
              setPage(1)
            }}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium capitalize transition',
              status === option
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
            )}
          >
            {option ? option.toLowerCase() : 'All'}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {applicationsQuery.isLoading ? (
          <PageLoader />
        ) : applications.length === 0 ? (
          <EmptyState
            icon={UserRound}
            title="No applications here yet"
            description="When candidates apply to your offers, they will appear in this list."
          />
        ) : (
          <div className="space-y-3">
            {applications.map((application) => (
              <article key={application.id} className="card p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-600">
                      {initials(application.user?.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {application.user?.name || 'Candidate'}
                        </p>
                        <ApplicationStatusBadge
                          status={application.status}
                          label={application.status_label}
                        />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{application.user?.email}</p>
                      <p className="mt-1.5 text-xs text-slate-500">
                        Applied to{' '}
                        <Link
                          to={`/offers/${application.offer?.id}`}
                          className="font-semibold text-slate-700 hover:text-brand-600"
                        >
                          {application.offer?.title}
                        </Link>{' '}
                        · {formatDate(application.created_at)}
                      </p>
                      {application.cover_letter ? (
                        <details className="mt-3 rounded-xl bg-slate-50 px-4 py-2.5">
                          <summary className="cursor-pointer text-xs font-semibold text-slate-600">
                            Cover letter
                          </summary>
                          <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                            {application.cover_letter}
                          </p>
                        </details>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <label htmlFor={`status-${application.id}`} className="sr-only">
                      Application status
                    </label>
                    <select
                      id={`status-${application.id}`}
                      value={application.status}
                      onChange={(event) => handleStatus(application, event.target.value)}
                      disabled={updateStatus.isPending}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm outline-none focus:border-brand-500 disabled:opacity-60"
                    >
                      <option value="PENDING">Pending</option>
                      <option value="REVIEWED">Reviewed</option>
                      <option value="SHORTLISTED">Shortlisted</option>
                      <option value="ACCEPTED">Accepted</option>
                      <option value="REJECTED">Rejected</option>
                    </select>

                    {application.cv_url ? (
                      <button
                        type="button"
                        onClick={() => handleDownload(application)}
                        disabled={downloadingId === application.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadingId === application.id ? 'Preparing…' : 'CV'}
                      </button>
                    ) : null}

                    {application.user?.email ? (
                      <a
                        href={`mailto:${application.user.email}?subject=${encodeURIComponent(
                          `Your application for ${application.offer?.title || 'our offer'}`,
                        )}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Email
                      </a>
                    ) : null}

                    {application.user ? (
                      <button
                        type="button"
                        onClick={() => handleMessage(application)}
                        disabled={startConversation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Message
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {meta ? <Pagination meta={meta} onPageChange={setPage} className="mt-8" /> : null}
      </div>
    </div>
  )
}

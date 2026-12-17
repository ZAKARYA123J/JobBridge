import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Download, Mail, MessageSquare, UserRound, Video, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { EmptyState } from '../components/ui/EmptyState'
import { PageLoader } from '../components/ui/Spinner'
import { Pagination } from '../components/ui/Pagination'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { UserAvatar } from '../components/ui/UserAvatar'
import {
  downloadApplicationCv,
  useApplications,
  useUpdateApplicationStatus,
} from '../hooks/useApplications'
import { useStartConversation } from '../hooks/useChat'
import { cn, formatDate } from '../lib/format'

const statuses = ['', 'PENDING', 'REVIEWED', 'SHORTLISTED', 'ACCEPTED', 'REJECTED']

export function RecruiterApplicationsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const offerId = searchParams.get('offer_id') || ''
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const applicationsQuery = useApplications({ offer_id: offerId, status, page })
  const updateStatus = useUpdateApplicationStatus()
  const startConversation = useStartConversation()
  const [downloadingId, setDownloadingId] = useState(null)

  const applications = applicationsQuery.data?.data || []
  const meta = applicationsQuery.data?.meta
  const filteredOffer = applications[0]?.offer

  async function handleStatus(application, newStatus) {
    try {
      await updateStatus.mutateAsync({ id: application.id, status: newStatus })
      toast.success(t('recruiterApplications.statusUpdated'))
    } catch {
      toast.error(t('recruiterApplications.statusError'))
    }
  }

  async function handleDownload(application) {
    setDownloadingId(application.id)
    try {
      await downloadApplicationCv(application)
    } catch {
      toast.error(t('recruiterApplications.downloadError'))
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
      navigate(`/messages/${conversation.id}`)
    } catch {
      toast.error(t('recruiterApplications.messageError'))
    }
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{t('recruiterApplications.eyebrow')}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t('recruiterApplications.title')}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {meta ? t('recruiterApplications.count', { count: meta.total }) : t('recruiterApplications.review')}
            {offerId && filteredOffer ? t('recruiterApplications.forOffer', { title: filteredOffer.title }) : ''}
          </p>
        </div>
        <Link
          to="/recruiter/offers"
          className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          {t('recruiterApplications.viewMyOffers')}
        </Link>
      </div>

      {offerId ? (
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700">
          <span>{t('recruiterApplications.filteredBy', { id: offerId })}</span>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="rounded-full p-0.5 hover:bg-brand-100"
            aria-label={t('recruiterApplications.clearFilter')}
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
            aria-pressed={status === option}
            onClick={() => {
              setStatus(option)
              setPage(1)
            }}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
              status === option
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
            )}
          >
            {option ? t(`statuses.${option}`) : t('recruiterApplications.all')}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {applicationsQuery.isLoading ? (
          <PageLoader />
        ) : applicationsQuery.isError ? (
          <QueryErrorState onRetry={() => applicationsQuery.refetch()} />
        ) : applications.length === 0 ? (
          <EmptyState
            icon={UserRound}
            title={t('recruiterApplications.emptyTitle')}
            description={t('recruiterApplications.emptyDesc')}
          />
        ) : (
          <div className="space-y-3">
            {applications.map((application) => (
              <article key={application.id} className="card p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <UserAvatar
                      user={application.user}
                      name={t('recruiterApplications.candidate')}
                      shape="rounded"
                      className="h-11 w-11 bg-slate-100 text-sm font-bold text-slate-600"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {application.user?.name || t('recruiterApplications.candidate')}
                        </p>
                        <ApplicationStatusBadge
                          status={application.status}
                          label={application.status_label}
                        />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{application.user?.email}</p>
                      <p className="mt-1.5 text-xs text-slate-500">
                        {t('recruiterApplications.appliedTo')}{' '}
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
                            {t('recruiterApplications.coverLetter')}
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
                      {t('recruiterApplications.statusAria')}
                    </label>
                    <select
                      id={`status-${application.id}`}
                      value={application.status}
                      onChange={(event) => handleStatus(application, event.target.value)}
                      disabled={updateStatus.isPending}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm outline-none focus:border-brand-500 disabled:opacity-60"
                    >
                      <option value="PENDING">{t('statuses.PENDING')}</option>
                      <option value="REVIEWED">{t('statuses.REVIEWED')}</option>
                      <option value="SHORTLISTED">{t('statuses.SHORTLISTED')}</option>
                      <option value="ACCEPTED">{t('statuses.ACCEPTED')}</option>
                      <option value="REJECTED">{t('statuses.REJECTED')}</option>
                    </select>

                    {application.cv_url ? (
                      <button
                        type="button"
                        onClick={() => handleDownload(application)}
                        disabled={downloadingId === application.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadingId === application.id ? t('recruiterApplications.preparing') : t('recruiterApplications.cv')}
                      </button>
                    ) : null}

                    {application.video_url ? (
                      <details className="basis-full rounded-xl border border-slate-200 bg-slate-50 p-3 lg:basis-auto">
                        <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-slate-600">
                          <Video className="h-3.5 w-3.5" />
                          {t('recruiterApplications.video')}
                        </summary>
                        <video
                          src={application.video_url}
                          controls
                          playsInline
                          preload="metadata"
                          className="mt-3 max-h-96 w-full rounded-lg bg-slate-900 lg:w-[28rem]"
                          aria-label={`${t('recruiterApplications.video')} — ${application.user?.name || t('recruiterApplications.candidate')}`}
                        />
                      </details>
                    ) : null}

                    {application.user?.email ? (
                      <a
                        href={`mailto:${application.user.email}?subject=${encodeURIComponent(
                          t('recruiterApplications.emailSubject', {
                            title: application.offer?.title || t('recruiterApplications.title'),
                          }),
                        )}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {t('recruiterApplications.email')}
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
                        {t('recruiterApplications.message')}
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

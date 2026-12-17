import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, Check, Download, ExternalLink, FileText, History, Trash2, Video, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { DashboardHeader } from '../components/dashboard/DashboardHeader'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { OrganizationLogo } from '../components/ui/OrganizationLogo'
import { PageLoader } from '../components/ui/Spinner'
import { Pagination } from '../components/ui/Pagination'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { SecureVideo } from '../components/ui/SecureVideo'
import {
  downloadApplicationCv,
  useApplications,
  useWithdrawApplication,
} from '../hooks/useApplications'
import { useRespondInterview } from '../hooks/useInterviews'
import { cn, formatDate, formatDateTime } from '../lib/format'
import { enumLabel } from '../lib/enums'

const statuses = [
  { value: '', labelKey: 'common.all' },
  { value: 'PENDING', labelKey: 'statuses.PENDING' },
  { value: 'REVIEWED', labelKey: 'statuses.REVIEWED' },
  { value: 'SHORTLISTED', labelKey: 'statuses.SHORTLISTED' },
  { value: 'INTERVIEW_SCHEDULED', labelKey: 'statuses.INTERVIEW_SCHEDULED' },
  { value: 'OFFER_SENT', labelKey: 'statuses.OFFER_SENT' },
  { value: 'ACCEPTED', labelKey: 'statuses.ACCEPTED' },
  { value: 'REJECTED', labelKey: 'statuses.REJECTED' },
  { value: 'WITHDRAWN', labelKey: 'statuses.WITHDRAWN' },
]

export function MyApplicationsPage() {
  const { t } = useTranslation()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const applicationsQuery = useApplications({ status, page })
  const withdraw = useWithdrawApplication()
  const respondInterview = useRespondInterview()
  const [downloadingId, setDownloadingId] = useState(null)
  const [confirmWithdrawApp, setConfirmWithdrawApp] = useState(null)
  const [responseMessages, setResponseMessages] = useState({})

  const applications = applicationsQuery.data?.data || []
  const meta = applicationsQuery.data?.meta

  async function handleDownload(application) {
    setDownloadingId(application.id)
    try {
      await downloadApplicationCv(application)
    } catch {
      toast.error(t('myApplications.downloadError'))
    } finally {
      setDownloadingId(null)
    }
  }

  function handleWithdraw(application) {
    setConfirmWithdrawApp(application)
  }

  async function confirmWithdraw() {
    if (!confirmWithdrawApp) return
    try {
      await withdraw.mutateAsync(confirmWithdrawApp.id)
      toast.success(t('myApplications.withdrawSuccess'))
      setConfirmWithdrawApp(null)
    } catch {
      toast.error(t('myApplications.withdrawError'))
    }
  }

  async function handleInterviewResponse(interview, nextStatus) {
    try {
      await respondInterview.mutateAsync({
        id: interview.id,
        status: nextStatus,
        message: responseMessages[interview.id] || '',
      })
      toast.success(
        nextStatus === 'ACCEPTED'
          ? t('myApplications.acceptSuccess')
          : nextStatus === 'DECLINED'
            ? t('myApplications.declineSuccess')
            : t('myApplications.rescheduleSuccess'),
      )
    } catch {
      toast.error(t('myApplications.respondError'))
    }
  }

  return (
    <div className="container-page py-8">
      <DashboardHeader
        eyebrow={t('myApplications.eyebrow')}
        title={t('myApplications.title')}
        description={t('myApplications.description')}
        action={{ to: '/jobs', label: t('myApplications.findMore') }}
      />

      <div className="mt-6 flex flex-wrap gap-1.5">
        {statuses.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={status === option.value}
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
            {t(option.labelKey)}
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
            icon={FileText}
            title={status ? t('myApplications.emptyFilteredTitle') : t('myApplications.emptyTitle')}
            description={
              status ? t('myApplications.emptyFilteredDesc') : t('myApplications.emptyDesc')
            }
            action={
              <Link to="/jobs" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
                {t('myApplications.browseJobs')}
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {applications.map((application) => {
              const interviews = application.interviews || []
              return (
                <article key={application.id} className="card p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <OrganizationLogo
                        organization={application.offer?.organization}
                        name={application.offer?.organization?.name}
                        className="h-11 w-11 text-sm"
                      />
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
                          {application.offer?.contract_type
                            ? ` · ${enumLabel(
                                t,
                                'contractType',
                                application.offer.contract_type,
                                application.offer.contract_type_label,
                              )}`
                            : ''}
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          {t('myApplications.appliedOn', { date: formatDate(application.created_at) })}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Link
                        to={`/offers/${application.offer?.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {t('myApplications.viewOffer')}
                      </Link>
                      {application.cv_url ? (
                        <button
                          type="button"
                          onClick={() => handleDownload(application)}
                          disabled={downloadingId === application.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {downloadingId === application.id ? t('myApplications.preparing') : t('myApplications.myCv')}
                        </button>
                      ) : null}
                      {application.status !== 'ACCEPTED' && application.status !== 'REJECTED' && application.status !== 'WITHDRAWN' ? (
                        <button
                          type="button"
                          onClick={() => handleWithdraw(application)}
                          disabled={withdraw.isPending}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t('myApplications.withdraw')}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {application.status && t(`myApplications.statusExplain.${application.status}`) ? (
                    <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        {t('myApplications.statusGuide')}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">
                        {t(`myApplications.statusExplain.${application.status}`, { defaultValue: '' })}
                      </p>
                    </div>
                  ) : null}

                  {interviews.length ? (
                    <div className="mt-4 space-y-3">
                      {interviews.map((interview) => {
                        const isPendingResponse = interview.status === 'SCHEDULED'
                        return (
                          <div key={interview.id} className="rounded-xl border border-brand-200 bg-brand-50/40 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                <CalendarClock className="h-4 w-4 text-brand-600" />
                                {t('myApplications.interview')} · {formatDateTime(interview.scheduled_at)}
                              </p>
                              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                                {enumLabel(t, 'interviewStatus', interview.status, interview.status_label)}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                              <span>{enumLabel(t, 'interviewType', interview.type, interview.type_label)}</span>
                              <span>{t('interviews.duration', { count: interview.duration_minutes })}</span>
                              {interview.location ? <span>{interview.location}</span> : null}
                              {interview.meeting_link ? (
                                <a href={interview.meeting_link} target="_blank" rel="noreferrer" className="font-semibold text-brand-600 underline">
                                  {t('interviews.joinMeeting')}
                                </a>
                              ) : null}
                            </div>
                            {interview.type === 'ONLINE' &&
                            !interview.video_ended_at &&
                            !['CANCELLED', 'DECLINED', 'COMPLETED'].includes(interview.status) ? (
                              <Link
                                to={interview.video_call_path || `/interviews/${interview.id}/call`}
                                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                              >
                                <Video className="h-3.5 w-3.5" />
                                {t('interviews.joinVideoCall', { defaultValue: 'Join video interview' })}
                              </Link>
                            ) : null}
                            {interview.instructions ? (
                              <p className="mt-2 whitespace-pre-line text-xs leading-5 text-slate-600">{interview.instructions}</p>
                            ) : null}
                            {isPendingResponse ? (
                              <div className="mt-3 space-y-2">
                                <textarea
                                  rows={2}
                                  value={responseMessages[interview.id] || ''}
                                  onChange={(event) =>
                                    setResponseMessages((current) => ({ ...current, [interview.id]: event.target.value }))
                                  }
                                  placeholder={t('myApplications.messagePlaceholder')}
                                  className="field-textarea bg-white"
                                />
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleInterviewResponse(interview, 'ACCEPTED')}
                                    disabled={respondInterview.isPending}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    {t('myApplications.accept')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleInterviewResponse(interview, 'DECLINED')}
                                    disabled={respondInterview.isPending}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    {t('myApplications.decline')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleInterviewResponse(interview, 'RESCHEDULE_REQUESTED')}
                                    disabled={respondInterview.isPending}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                                  >
                                    {t('myApplications.requestReschedule')}
                                  </button>
                                </div>
                              </div>
                            ) : interview.response_message ? (
                              <p className="mt-2 text-xs text-slate-600">{interview.response_message}</p>
                            ) : null}
                          </div>
                        )
                      })}
                    </div>
                  ) : null}

                  {application.status_history?.length ? (
                    <details className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
                      <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <History className="h-3.5 w-3.5" />
                        {t('myApplications.timeline')}
                      </summary>
                      <ol className="mt-3 space-y-2 border-l border-slate-200 pl-3">
                        {application.status_history.map((entry) => (
                          <li key={entry.id} className="text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">
                              {t(`statuses.${entry.to_status}`, { defaultValue: entry.to_status_label })}
                            </span>
                            <span className="ml-2 text-slate-400">{formatDateTime(entry.created_at)}</span>
                            {entry.note ? <p className="mt-0.5 text-slate-500">{entry.note}</p> : null}
                          </li>
                        ))}
                      </ol>
                    </details>
                  ) : null}

                  {application.cover_letter ? (
                    <details className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
                      <summary className="cursor-pointer text-xs font-semibold text-slate-600">
                        {t('myApplications.coverLetter')}
                      </summary>
                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                        {application.cover_letter}
                      </p>
                    </details>
                  ) : null}

                  {application.has_video && application.video_url ? (
                    <details className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <Video className="h-3.5 w-3.5" />
                        {t('myApplications.video')}
                      </summary>
                      <div className="mt-3 max-w-lg">
                        <SecureVideo
                          url={application.video_url}
                          className="aspect-video"
                          ariaLabel={t('myApplications.video')}
                        />
                      </div>
                    </details>
                  ) : null}
                </article>
              )
            })}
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

      <ConfirmDialog
        open={Boolean(confirmWithdrawApp)}
        onClose={() => setConfirmWithdrawApp(null)}
        onConfirm={confirmWithdraw}
        title={t('myApplications.withdraw')}
        description={t('myApplications.withdrawConfirm')}
        confirmLabel={t('myApplications.withdraw')}
        loading={withdraw.isPending}
      />
    </div>
  )
}

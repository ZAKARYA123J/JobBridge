import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarClock, Check, ExternalLink, MapPin, Video, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '../components/ui/EmptyState'
import { PageLoader } from '../components/ui/Spinner'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { UserAvatar } from '../components/ui/UserAvatar'
import { useInterviews, useCancelInterview, useRespondInterview } from '../hooks/useInterviews'
import { useAuthStore } from '../stores/authStore'
import { cn, formatDateTime } from '../lib/format'
import { enumLabel } from '../lib/enums'

const tabs = ['upcoming', 'all', 'past']

export function InterviewsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const isCandidate = user?.role === 'CANDIDATE'
  const isRecruiter = user?.role === 'RECRUITER'
  const [tab, setTab] = useState('upcoming')
  const [now] = useState(() => Date.now())
  const [messages, setMessages] = useState({})
  const interviewsQuery = useInterviews(tab === 'upcoming' ? { upcoming: 1, per_page: 50 } : { per_page: 50 })
  const respond = useRespondInterview()
  const cancel = useCancelInterview()

  const interviews = (interviewsQuery.data?.data || []).filter((interview) => {
    if (tab !== 'past') return true
    return new Date(interview.scheduled_at).getTime() < now || ['CANCELLED', 'DECLINED', 'COMPLETED'].includes(interview.status)
  })

  async function handleRespond(interview, status) {
    try {
      await respond.mutateAsync({ id: interview.id, status, message: messages[interview.id] || '' })
      toast.success(t('interviews.respondSuccess'))
    } catch {
      toast.error(t('interviews.respondError'))
    }
  }

  async function handleCancel(interview) {
    try {
      await cancel.mutateAsync(interview.id)
      toast.success(t('interviews.cancelSuccess'))
    } catch {
      toast.error(t('interviews.error'))
    }
  }

  return (
    <div className="container-page max-w-4xl py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{t('interviews.eyebrow')}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{t('interviews.title')}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{t('interviews.description')}</p>
        </div>
        <Link
          to={isCandidate ? '/applications' : '/recruiter/applications'}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('interviews.backToApplications')}
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap gap-1.5">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            aria-pressed={tab === item}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
              tab === item
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
            )}
          >
            {t(`interviews.${item}`)}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {interviewsQuery.isLoading ? (
          <PageLoader />
        ) : interviewsQuery.isError ? (
          <QueryErrorState onRetry={() => interviewsQuery.refetch()} />
        ) : interviews.length === 0 ? (
          <EmptyState icon={CalendarClock} title={t('interviews.emptyTitle')} description={t('interviews.emptyDesc')} />
        ) : (
          <div className="space-y-3">
            {interviews.map((interview) => {
              const application = interview.application
              const canRespond = isCandidate && interview.status === 'SCHEDULED'
              const canManage = isRecruiter && !['CANCELLED', 'COMPLETED'].includes(interview.status)
              return (
                <article key={interview.id} className="card p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      {isRecruiter ? (
                        <UserAvatar user={application?.user} shape="rounded" className="h-11 w-11 bg-slate-100 text-sm font-bold text-slate-600" />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                          <CalendarClock className="h-5 w-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {isRecruiter ? application?.user?.name : application?.offer?.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {isRecruiter ? application?.offer?.title : application?.offer?.organization?.name}
                        </p>
                        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                            <CalendarClock className="h-3.5 w-3.5 text-brand-600" />
                            {formatDateTime(interview.scheduled_at)}
                          </span>
                          <span>{enumLabel(t, 'interviewType', interview.type, interview.type_label)}</span>
                          <span>{t('interviews.duration', { count: interview.duration_minutes })}</span>
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      {enumLabel(t, 'interviewStatus', interview.status, interview.status_label)}
                    </span>
                  </div>

                  {interview.type === 'ONLINE' &&
                  !interview.video_ended_at &&
                  !['CANCELLED', 'DECLINED', 'COMPLETED'].includes(interview.status) ? (
                    <div className="mt-3">
                      <Link
                        to={interview.video_call_path || `/interviews/${interview.id}/call`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700"
                      >
                        <Video className="h-3.5 w-3.5" />
                        {t('interviews.joinVideoCall', { defaultValue: 'Join video interview' })}
                      </Link>
                    </div>
                  ) : null}

                  <div className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 sm:grid-cols-2">
                    {interview.location ? (
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {interview.location}
                      </p>
                    ) : null}
                    {interview.meeting_link ? (
                      <a
                        href={interview.meeting_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
                      >
                        <Video className="h-3.5 w-3.5" />
                        {t('interviews.joinMeeting')}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                    {interview.instructions ? (
                      <p className="sm:col-span-2 whitespace-pre-line">{interview.instructions}</p>
                    ) : null}
                    {interview.reschedule_message ? (
                      <p className="sm:col-span-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">
                        {t('interviews.rescheduleRequested')}: {interview.reschedule_message}
                      </p>
                    ) : null}
                  </div>

                  {canRespond ? (
                    <div className="mt-3 space-y-2">
                      <textarea
                        rows={2}
                        value={messages[interview.id] || ''}
                        onChange={(event) => setMessages((current) => ({ ...current, [interview.id]: event.target.value }))}
                        placeholder={t('interviews.messagePlaceholder')}
                        className="field-textarea"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleRespond(interview, 'ACCEPTED')}
                          disabled={respond.isPending}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {t('interviews.accept')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespond(interview, 'DECLINED')}
                          disabled={respond.isPending}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                        >
                          <X className="h-3.5 w-3.5" />
                          {t('interviews.decline')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespond(interview, 'RESCHEDULE_REQUESTED')}
                          disabled={respond.isPending}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {t('interviews.requestReschedule')}
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {canManage ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCancel(interview)}
                        disabled={cancel.isPending}
                        className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                      >
                        {t('interviews.cancel')}
                      </button>
                    </div>
                  ) : null}
                </article>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  CalendarClock,
  Columns3,
  Download,
  FileDown,
  Filter,
  GitCompare,
  List,
  Mail,
  MessageSquare,
  Save,
  Star,
  UserRound,
  Video,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { ApplicationStatusBadge } from '../components/applications/ApplicationStatusBadge'
import { EmptyState } from '../components/ui/EmptyState'
import { Modal } from '../components/ui/Modal'
import { PageLoader } from '../components/ui/Spinner'
import { Pagination } from '../components/ui/Pagination'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { SecureVideo } from '../components/ui/SecureVideo'
import { UserAvatar } from '../components/ui/UserAvatar'
import {
  downloadApplicationCv,
  exportApplicationsCsv,
  useAddApplicationNote,
  useApplications,
  useCompareApplications,
  useUpdateApplicationStatus,
} from '../hooks/useApplications'
import {
  useCancelInterview,
  useScheduleInterview,
  useUpdateInterview,
} from '../hooks/useInterviews'
import { useStartConversation } from '../hooks/useChat'
import { getErrorMessage } from '../lib/api'
import { enumLabel, localizeOptions } from '../lib/enums'
import { cn, formatDate, formatDateTime } from '../lib/format'

const statuses = [
  '',
  'PENDING',
  'REVIEWED',
  'SHORTLISTED',
  'INTERVIEW_SCHEDULED',
  'OFFER_SENT',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
]
const kanbanStatuses = statuses.filter(Boolean)

function toDateTimeLocal(value) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16)
}

function emptyInterviewForm() {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  tomorrow.setMinutes(0, 0, 0)
  return {
    scheduled_at: toDateTimeLocal(tomorrow.toISOString()),
    duration_minutes: 45,
    type: 'ONLINE',
    location: '',
    meeting_link: '',
    instructions: '',
  }
}

export function RecruiterApplicationsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const offerId = searchParams.get('offer_id') || ''
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [view, setView] = useState('list')
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState({ q: '', institution: '', degree: '', skill: '', min_rating: '' })
  const [compareIds, setCompareIds] = useState([])
  const [compareData, setCompareData] = useState(null)
  const [profileApplication, setProfileApplication] = useState(null)
  const [interviewTarget, setInterviewTarget] = useState(null)
  const [interviewForm, setInterviewForm] = useState(emptyInterviewForm())
  const [noteDrafts, setNoteDrafts] = useState({})
  const [downloadingId, setDownloadingId] = useState(null)
  const [exporting, setExporting] = useState(false)
  const [draggingId, setDraggingId] = useState(null)

  const queryFilters = {
    offer_id: offerId,
    status,
    page,
    per_page: view === 'kanban' ? 50 : 12,
    ...filters,
  }
  const applicationsQuery = useApplications(queryFilters)
  const updateStatus = useUpdateApplicationStatus()
  const addNote = useAddApplicationNote()
  const compareApplications = useCompareApplications()
  const scheduleInterview = useScheduleInterview()
  const updateInterview = useUpdateInterview()
  const cancelInterview = useCancelInterview()
  const startConversation = useStartConversation()

  const applications = applicationsQuery.data?.data || []
  const meta = applicationsQuery.data?.meta
  const filteredOffer = applications[0]?.offer
  const activeFilterCount = Object.values(filters).filter(Boolean).length

  const grouped = Object.fromEntries(kanbanStatuses.map((item) => [item, []]))
  applications.forEach((application) => {
    if (grouped[application.status]) grouped[application.status].push(application)
  })

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }))
    setPage(1)
  }

  function clearFilters() {
    setFilters({ q: '', institution: '', degree: '', skill: '', min_rating: '' })
    setPage(1)
  }

  async function handleStatus(application, newStatus) {
    try {
      await updateStatus.mutateAsync({ id: application.id, status: newStatus })
      toast.success(t('recruiterApplications.statusUpdated'))
    } catch {
      toast.error(t('recruiterApplications.statusError'))
    }
  }

  async function handleRating(application, rating) {
    try {
      await updateStatus.mutateAsync({ id: application.id, rating: rating ? Number(rating) : null })
      toast.success(t('recruiterApplications.ratingSaved'))
    } catch {
      toast.error(t('recruiterApplications.ratingError'))
    }
  }

  async function handleSaveNote(application) {
    const note = (noteDrafts[application.id] || '').trim()
    if (!note) return
    try {
      await addNote.mutateAsync({ id: application.id, note })
      setNoteDrafts((current) => ({ ...current, [application.id]: '' }))
      toast.success(t('recruiterApplications.noteSaved'))
    } catch {
      toast.error(t('recruiterApplications.noteError'))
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

  async function handleExport() {
    setExporting(true)
    try {
      await exportApplicationsCsv({ offer_id: offerId, status, ...filters })
    } catch {
      toast.error(t('recruiterApplications.exportError'))
    } finally {
      setExporting(false)
    }
  }

  function toggleCompare(id) {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      if (current.length >= 4) {
        toast.error(t('recruiterApplications.maxCompare', { defaultValue: 'You can compare up to 4 candidates.' }))
        return current
      }
      return [...current, id]
    })
  }

  async function openCompare() {
    if (compareIds.length < 2) return
    try {
      const data = await compareApplications.mutateAsync(compareIds)
      setCompareData(data)
    } catch {
      toast.error(t('common.genericError'))
    }
  }

  function openInterviewModal(application, interview = null) {
    setInterviewTarget({ application, interview })
    if (interview) {
      setInterviewForm({
        scheduled_at: toDateTimeLocal(interview.scheduled_at),
        duration_minutes: interview.duration_minutes || 45,
        type: interview.type || 'ONLINE',
        location: interview.location || '',
        meeting_link: interview.meeting_link || '',
        instructions: interview.instructions || '',
      })
    } else {
      setInterviewForm(emptyInterviewForm())
    }
  }

  async function handleInterviewSubmit(event) {
    event.preventDefault()
    if (!interviewTarget) return
    const payload = {
      scheduled_at: new Date(interviewForm.scheduled_at).toISOString(),
      duration_minutes: Number(interviewForm.duration_minutes) || 45,
      type: interviewForm.type,
      location: interviewForm.location.trim() || null,
      meeting_link: interviewForm.meeting_link.trim() || null,
      instructions: interviewForm.instructions.trim() || null,
    }
    try {
      if (interviewTarget.interview) {
        await updateInterview.mutateAsync({ id: interviewTarget.interview.id, ...payload })
        toast.success(t('recruiterApplications.interviewUpdated'))
      } else {
        await scheduleInterview.mutateAsync({
          applicationId: interviewTarget.application.id,
          ...payload,
        })
        toast.success(t('recruiterApplications.interviewScheduled'))
      }
      setInterviewTarget(null)
    } catch (error) {
      toast.error(getErrorMessage(error, t('recruiterApplications.interviewError')))
    }
  }

  async function handleCancelInterview(interview) {
    try {
      await cancelInterview.mutateAsync(interview.id)
      toast.success(t('recruiterApplications.interviewCancelled'))
      setInterviewTarget(null)
    } catch (error) {
      toast.error(getErrorMessage(error, t('recruiterApplications.interviewError')))
    }
  }

  function handleDrop(newStatus) {
    if (!draggingId) return
    const application = applications.find((item) => item.id === draggingId)
    setDraggingId(null)
    if (application && application.status !== newStatus) {
      handleStatus(application, newStatus)
    }
  }

  function renderApplicationCard(application, compact = false) {
    const interviews = application.interviews || []
    const activeInterview = interviews.find((interview) => !['CANCELLED', 'DECLINED'].includes(interview.status)) || null
    const selected = compareIds.includes(application.id)

    return (
      <article
        key={application.id}
        draggable={view === 'kanban'}
        onDragStart={() => setDraggingId(application.id)}
        className={cn(
          'card p-5',
          compact && 'p-4',
          selected && 'border-brand-300 ring-2 ring-brand-100',
        )}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <UserAvatar
              user={application.user}
              name={t('recruiterApplications.candidate')}
              shape="rounded"
              className="h-11 w-11 bg-slate-100 text-sm font-bold text-slate-600"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  {application.user?.name || t('recruiterApplications.candidate')}
                </p>
                <ApplicationStatusBadge status={application.status} label={application.status_label} />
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
              {application.user?.institution || application.user?.degree ? (
                <p className="mt-1 text-xs text-slate-500">
                  {[application.user?.institution, application.user?.degree, application.user?.field_of_study]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              ) : null}
            </div>
            <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <input
                type="checkbox"
                checked={selected}
                onChange={() => toggleCompare(application.id)}
                className="accent-brand-600"
              />
              {t('recruiterApplications.compare')}
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              {kanbanStatuses.map((item) => (
                <option key={item} value={item}>
                  {t(`statuses.${item}`)}
                </option>
              ))}
            </select>

            <label htmlFor={`rating-${application.id}`} className="sr-only">
              {t('recruiterApplications.rating')}
            </label>
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 shadow-sm">
              <Star className="h-3.5 w-3.5 text-amber-500" />
              <select
                id={`rating-${application.id}`}
                value={application.rating || ''}
                onChange={(event) => handleRating(application, event.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 outline-none"
              >
                <option value="">{t('recruiterApplications.noRating')}</option>
                {[1, 2, 3, 4, 5].map((value) => (
                  <option key={value} value={value}>{value}/5</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setProfileApplication(application)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <UserRound className="h-3.5 w-3.5" />
              {t('recruiterApplications.candidateProfile')}
            </button>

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
            ) : (
              <span className="text-xs text-slate-400">{t('recruiterApplications.noCv')}</span>
            )}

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

            <button
              type="button"
              onClick={() => openInterviewModal(application, activeInterview || null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              {activeInterview ? t('recruiterApplications.rescheduleInterview') : t('recruiterApplications.scheduleInterview')}
            </button>
          </div>
        </div>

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

        {application.answers?.length ? (
          <details className="mt-2 rounded-xl bg-slate-50 px-4 py-2.5">
            <summary className="cursor-pointer text-xs font-semibold text-slate-600">
              {t('recruiterApplications.answers')}
            </summary>
            <ol className="mt-2 space-y-2 text-sm text-slate-600">
              {(application.offer?.screening_questions || []).map((question, index) => (
                <li key={index}>
                  <p className="text-xs font-semibold text-slate-700">{question}</p>
                  <p className="mt-0.5 whitespace-pre-line">{application.answers[index] || '—'}</p>
                </li>
              ))}
              {!application.offer?.screening_questions?.length ? (
                <li>{application.answers.join(', ')}</li>
              ) : null}
            </ol>
          </details>
        ) : null}

        {application.has_video && application.video_url ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-2">
              <Video className="h-4 w-4 text-brand-600" />
              <div>
                <p className="text-xs font-semibold text-slate-800">{t('recruiterApplications.videoSection')}</p>
                <p className="text-[11px] text-slate-500">
                  {t('recruiterApplications.videoDesc')}
                  {application.video_filename ? ` · ${application.video_filename}` : ''}
                </p>
              </div>
            </div>
            <div className="mt-3 max-w-xl">
              <SecureVideo
                url={application.video_url}
                className="aspect-video"
                ariaLabel={`${t('recruiterApplications.videoSection')} — ${application.user?.name || ''}`}
              />
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-400">{t('recruiterApplications.noVideo')}</p>
        )}

        {interviews.length ? (
          <div className="mt-4 space-y-2">
            {interviews.map((interview) => (
              <div key={interview.id} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                    {formatDateTime(interview.scheduled_at)} · {t('interviews.duration', { count: interview.duration_minutes })}
                  </p>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                    {enumLabel(t, 'interviewStatus', interview.status, interview.status_label)}
                  </span>
                </div>
                <p className="mt-1 text-slate-500">
                  {enumLabel(t, 'interviewType', interview.type, interview.type_label)}
                  {interview.location ? ` · ${interview.location}` : ''}
                  {interview.meeting_link ? (
                    <>
                      {' · '}
                      <a href={interview.meeting_link} target="_blank" rel="noreferrer" className="font-semibold text-brand-600 underline">
                        {t('interviews.meetingLink')}
                      </a>
                    </>
                  ) : null}
                </p>
                {interview.type === 'ONLINE' &&
                !interview.video_ended_at &&
                !['CANCELLED', 'DECLINED', 'COMPLETED'].includes(interview.status) ? (
                  <Link
                    to={interview.video_call_path || `/interviews/${interview.id}/call`}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-700"
                  >
                    <Video className="h-3 w-3" />
                    {t('interviews.joinVideoCall', { defaultValue: 'Join video interview' })}
                  </Link>
                ) : null}
                {interview.reschedule_message ? (
                  <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-amber-800">
                    {t('interviews.rescheduleRequested')}: {interview.reschedule_message}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="text-xs font-semibold text-slate-700">{t('recruiterApplications.notes')}</p>
          {application.notes?.length ? (
            <ul className="mt-2 space-y-1.5">
              {application.notes.map((note) => (
                <li key={note.id} className="rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-xs text-slate-700">
                  <p className="whitespace-pre-line">{note.note}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {note.recruiter?.name} · {formatDate(note.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-2 flex gap-2">
            <input
              type="text"
              value={noteDrafts[application.id] || ''}
              onChange={(event) =>
                setNoteDrafts((current) => ({ ...current, [application.id]: event.target.value }))
              }
              placeholder={t('recruiterApplications.notePlaceholder')}
              className="field-input flex-1 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => handleSaveNote(application)}
              disabled={addNote.isPending || !(noteDrafts[application.id] || '').trim()}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {t('recruiterApplications.saveNote')}
            </button>
          </div>
        </div>
      </article>
    )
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
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <FileDown className="h-4 w-4" />
            {t('recruiterApplications.exportCsv')}
          </button>
          <Link
            to="/recruiter/offers"
            className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            {t('recruiterApplications.viewMyOffers')}
          </Link>
        </div>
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

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {statuses.map((option) => (
            <button
              key={option || 'all'}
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((open) => !open)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
              showFilters || activeFilterCount
                ? 'border-brand-300 bg-brand-50 text-brand-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
            )}
          >
            <Filter className="h-3.5 w-3.5" />
            {t('recruiterApplications.filters')}
            {activeFilterCount ? ` (${activeFilterCount})` : ''}
          </button>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setView('list')}
              aria-pressed={view === 'list'}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold',
                view === 'list' ? 'bg-brand-50 text-brand-700' : 'text-slate-500',
              )}
            >
              <List className="h-3.5 w-3.5" />
              {t('recruiterApplications.list')}
            </button>
            <button
              type="button"
              onClick={() => setView('kanban')}
              aria-pressed={view === 'kanban'}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold',
                view === 'kanban' ? 'bg-brand-50 text-brand-700' : 'text-slate-500',
              )}
            >
              <Columns3 className="h-3.5 w-3.5" />
              {t('recruiterApplications.kanban')}
            </button>
          </div>
        </div>
      </div>

      {showFilters ? (
        <div className="card mt-3 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="search"
            value={filters.q}
            onChange={(event) => updateFilter('q', event.target.value)}
            placeholder={t('recruiterApplications.searchCandidates')}
            aria-label={t('recruiterApplications.searchCandidates')}
            className="field-input"
          />
          <input
            type="text"
            value={filters.institution}
            onChange={(event) => updateFilter('institution', event.target.value)}
            placeholder={t('recruiterApplications.institution')}
            aria-label={t('recruiterApplications.institution')}
            className="field-input"
          />
          <input
            type="text"
            value={filters.degree}
            onChange={(event) => updateFilter('degree', event.target.value)}
            placeholder={t('recruiterApplications.degree')}
            aria-label={t('recruiterApplications.degree')}
            className="field-input"
          />
          <input
            type="text"
            value={filters.skill}
            onChange={(event) => updateFilter('skill', event.target.value)}
            placeholder={t('recruiterApplications.skill')}
            aria-label={t('recruiterApplications.skill')}
            className="field-input"
          />
          <div className="flex items-center gap-2">
            <select
              value={filters.min_rating}
              onChange={(event) => updateFilter('min_rating', event.target.value)}
              aria-label={t('recruiterApplications.minRating')}
              className="field-select"
            >
              <option value="">{t('recruiterApplications.minRating')}</option>
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>{value}+</option>
              ))}
            </select>
            {activeFilterCount ? (
              <button type="button" onClick={clearFilters} className="text-xs font-semibold text-brand-600 hover:underline">
                {t('recruiterApplications.clearFilters')}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {compareIds.length >= 2 ? (
        <div className="sticky top-16 z-20 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200 bg-white px-4 py-2.5 shadow-sm">
          <p className="text-sm font-semibold text-slate-700">
            {t('recruiterApplications.compareSelected', { count: compareIds.length })}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={openCompare}
              disabled={compareApplications.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <GitCompare className="h-3.5 w-3.5" />
              {t('recruiterApplications.compare')}
            </button>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              {t('recruiterApplications.clearCompare')}
            </button>
          </div>
        </div>
      ) : null}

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
        ) : view === 'kanban' ? (
          <div className="flex gap-4 overflow-x-auto pb-4">
            {kanbanStatuses.map((columnStatus) => (
              <div
                key={columnStatus}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => handleDrop(columnStatus)}
                className="w-80 shrink-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold text-slate-800">{t(`statuses.${columnStatus}`)}</h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-500 ring-1 ring-slate-200">
                    {grouped[columnStatus]?.length || 0}
                  </span>
                </div>
                <div className="mt-3 space-y-3">
                  {grouped[columnStatus]?.length ? (
                    grouped[columnStatus].map((application) => renderApplicationCard(application, true))
                  ) : (
                    <p className="px-1 py-4 text-center text-xs text-slate-400">
                      {t('recruiterApplications.pipelineEmpty')}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {applications.map((application) => renderApplicationCard(application))}
          </div>
        )}

        {view === 'list' && meta ? <Pagination meta={meta} onPageChange={setPage} className="mt-8" /> : null}
      </div>

      {/* Candidate profile modal */}
      <Modal
        open={Boolean(profileApplication)}
        onClose={() => setProfileApplication(null)}
        title={profileApplication?.user?.name || t('recruiterApplications.candidateProfile')}
        description={profileApplication?.offer?.title}
        size="lg"
      >
        {profileApplication ? (
          <CandidateProfileDetails application={profileApplication} />
        ) : null}
      </Modal>

      {/* Interview modal */}
      <Modal
        open={Boolean(interviewTarget)}
        onClose={() => setInterviewTarget(null)}
        title={
          interviewTarget?.interview
            ? t('recruiterApplications.rescheduleInterview')
            : t('recruiterApplications.scheduleInterview')
        }
        description={interviewTarget?.application?.user?.name}
      >
        {interviewTarget ? (
          <form onSubmit={handleInterviewSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="interview-date" className="field-label">
                  {t('recruiterApplications.interviewDate')} <span className="text-rose-500">*</span>
                </label>
                <input
                  id="interview-date"
                  type="datetime-local"
                  required
                  value={interviewForm.scheduled_at}
                  onChange={(event) => setInterviewForm((current) => ({ ...current, scheduled_at: event.target.value }))}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="interview-duration" className="field-label">
                  {t('recruiterApplications.duration')}
                </label>
                <input
                  id="interview-duration"
                  type="number"
                  min="15"
                  max="480"
                  value={interviewForm.duration_minutes}
                  onChange={(event) => setInterviewForm((current) => ({ ...current, duration_minutes: event.target.value }))}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="interview-type" className="field-label">
                  {t('recruiterApplications.interviewType')} <span className="text-rose-500">*</span>
                </label>
                <select
                  id="interview-type"
                  value={interviewForm.type}
                  onChange={(event) => setInterviewForm((current) => ({ ...current, type: event.target.value }))}
                  className="field-select"
                >
                  {localizeOptions(t, 'interviewType', [
                    { value: 'ONLINE', label: 'Online' },
                    { value: 'PHONE', label: 'Phone' },
                    { value: 'ON_SITE', label: 'On-site' },
                  ]).map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              {interviewForm.type === 'ON_SITE' ? (
                <div>
                  <label htmlFor="interview-location" className="field-label">
                    {t('recruiterApplications.location')} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="interview-location"
                    type="text"
                    required
                    value={interviewForm.location}
                    onChange={(event) => setInterviewForm((current) => ({ ...current, location: event.target.value }))}
                    className="field-input"
                  />
                </div>
              ) : null}
            </div>
            <div>
              <label htmlFor="interview-instructions" className="field-label">
                {t('recruiterApplications.instructions')}
              </label>
              <textarea
                id="interview-instructions"
                rows={3}
                value={interviewForm.instructions}
                onChange={(event) => setInterviewForm((current) => ({ ...current, instructions: event.target.value }))}
                className="field-textarea"
              />
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              {interviewTarget.interview ? (
                <button
                  type="button"
                  onClick={() => handleCancelInterview(interviewTarget.interview)}
                  disabled={cancelInterview.isPending}
                  className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                >
                  {t('recruiterApplications.cancelInterview')}
                </button>
              ) : <span />}
              <button
                type="submit"
                disabled={scheduleInterview.isPending || updateInterview.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {scheduleInterview.isPending || updateInterview.isPending
                  ? t('common.saving')
                  : interviewTarget.interview
                    ? t('common.saveChanges')
                    : t('recruiterApplications.scheduleInterview')}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Compare modal */}
      <Modal
        open={Boolean(compareData)}
        onClose={() => setCompareData(null)}
        title={t('recruiterApplications.compare')}
        size="lg"
      >
        {compareData?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="p-2 font-semibold">{t('recruiterApplications.overview')}</th>
                  {compareData.map((application) => (
                    <th key={application.id} className="p-2 font-semibold text-slate-800">
                      <div className="flex items-center gap-2">
                        <UserAvatar user={application.user} shape="rounded" className="h-7 w-7 bg-slate-100" />
                        {application.user?.name}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="align-top text-slate-600">
                {[
                  ['status', (item) => t(`statuses.${item.status}`)],
                  ['rating', (item) => (item.rating ? `${item.rating}/5` : '—')],
                  ['education', (item) => [item.user?.institution, item.user?.degree].filter(Boolean).join(' · ') || '—'],
                  ['fieldOfStudy', (item) => item.user?.field_of_study || '—'],
                  ['desiredInternship', (item) => (item.user?.desired_internship_type ? enumLabel(t, 'internshipCategory', item.user.desired_internship_type) : '—')],
                  ['availability', (item) => item.user?.internship_availability_date ? formatDate(item.user.internship_availability_date) : '—'],
                  ['skills', (item) => (item.user?.technical_skills || []).join(', ') || '—'],
                  ['softSkills', (item) => (item.user?.soft_skills || []).join(', ') || '—'],
                  ['languages', (item) => (item.user?.languages || []).map((language) => `${language.language} (${enumLabel(t, 'languageLevel', language.level, language.level)})`).join(', ') || '—'],
                  ['coverLetter', (item) => item.cover_letter || '—'],
                ].map(([labelKey, render]) => (
                  <tr key={labelKey} className="border-b border-slate-100">
                    <th className="p-2 font-semibold text-slate-500">{t(`recruiterApplications.${labelKey}`)}</th>
                    {compareData.map((application) => (
                      <td key={application.id} className="p-2 whitespace-pre-line">{render(application)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}

function DetailRow({ label, children, fallback = '—' }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-700">{children || fallback}</dd>
    </div>
  )
}

function CandidateProfileDetails({ application }) {
  const { t } = useTranslation()
  const user = application.user || {}

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <UserAvatar user={user} shape="rounded" className="h-14 w-14 bg-slate-100 text-base font-bold text-slate-600" />
        <div>
          <p className="text-base font-semibold text-slate-900">{user.name}</p>
          <p className="text-xs text-slate-500">{user.headline || user.email}</p>
          <p className="mt-0.5 text-xs text-slate-500">{user.email}{user.phone ? ` · ${user.phone}` : ''}</p>
        </div>
      </div>
      <dl className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('recruiterApplications.education')}>{user.institution}</DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('recruiterApplications.fieldOfStudy')}>{user.field_of_study}</DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('recruiterApplications.degree')}>{user.degree}</DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('profile.currentAcademicYear')}>{user.current_academic_year}</DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('profile.graduationYear')}>{user.graduation_year}</DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('recruiterApplications.desiredInternship')}>
          {user.desired_internship_type ? enumLabel(t, 'internshipCategory', user.desired_internship_type) : ''}
        </DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('recruiterApplications.availability')}>
          {user.internship_availability_date ? formatDate(user.internship_availability_date) : ''}
        </DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('profile.location')}>{user.location}</DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('recruiterApplications.skills')}>{(user.technical_skills || []).join(', ')}</DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('recruiterApplications.softSkills')}>{(user.soft_skills || []).join(', ')}</DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('recruiterApplications.languages')}>
          {(user.languages || []).map((language) => `${language.language} (${enumLabel(t, 'languageLevel', language.level, language.level)})`).join(', ')}
        </DetailRow>
        <DetailRow fallback={t('recruiterApplications.noProfileDetails')} label={t('recruiterApplications.links')}>
          <span className="flex flex-wrap gap-2">
            {user.github_url ? <a className="text-brand-600 underline" href={user.github_url} target="_blank" rel="noreferrer">GitHub</a> : null}
            {user.linkedin_url ? <a className="text-brand-600 underline" href={user.linkedin_url} target="_blank" rel="noreferrer">LinkedIn</a> : null}
            {user.portfolio_url ? <a className="text-brand-600 underline" href={user.portfolio_url} target="_blank" rel="noreferrer">Portfolio</a> : null}
          </span>
        </DetailRow>
      </dl>
      {user.bio ? (
        <div>
          <p className="text-xs font-semibold text-slate-700">{t('profile.about')}</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">{user.bio}</p>
        </div>
      ) : null}
      {user.academic_projects?.length ? (
        <div>
          <p className="text-xs font-semibold text-slate-700">{t('recruiterApplications.projects')}</p>
          <ul className="mt-2 space-y-2">
            {user.academic_projects.map((project, index) => (
              <li key={index} className="rounded-lg border border-slate-200 p-3 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">{project.title}{project.year ? ` · ${project.year}` : ''}</p>
                {project.description ? <p className="mt-1 whitespace-pre-line">{project.description}</p> : null}
                {project.link ? <a href={project.link} target="_blank" rel="noreferrer" className="mt-1 inline-block text-brand-600 underline">{project.link}</a> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {user.experiences?.length ? (
        <div>
          <p className="text-xs font-semibold text-slate-700">{t('recruiterApplications.experiences')}</p>
          <ul className="mt-2 space-y-2">
            {user.experiences.map((experience, index) => (
              <li key={index} className="rounded-lg border border-slate-200 p-3 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">{experience.title}{experience.organization ? ` · ${experience.organization}` : ''}</p>
                {experience.start_date || experience.end_date ? (
                  <p className="mt-0.5 text-slate-400">{[experience.start_date, experience.end_date].filter(Boolean).join(' – ')}</p>
                ) : null}
                {experience.description ? <p className="mt-1 whitespace-pre-line">{experience.description}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold text-slate-700">{t('recruiterApplications.coverLetter')}</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">
            {application.cover_letter || t('recruiterApplications.noCoverLetter')}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-700">{t('recruiterApplications.answers')}</p>
          {application.answers?.length ? (
            <ul className="mt-1 space-y-1 text-sm text-slate-600">
              {application.answers.map((answer, index) => (
                <li key={index}>{answer}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-slate-500">{t('recruiterApplications.noAnswers')}</p>
          )}
        </div>
      </div>
    </div>
  )
}

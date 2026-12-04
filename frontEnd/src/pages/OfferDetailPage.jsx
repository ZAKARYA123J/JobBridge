import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  MessageSquare,
  Send,
  Users,
  Wifi,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { Badge } from '../components/ui/Badge'
import { PageLoader } from '../components/ui/Spinner'
import { EmptyState } from '../components/ui/EmptyState'
import { ApplyModal } from '../components/offers/ApplyModal'
import { useOffer, useToggleSavedOffer } from '../hooks/useOffers'
import { useStartConversation } from '../hooks/useChat'
import { useAuthStore } from '../stores/authStore'
import { useUiStore } from '../stores/uiStore'
import {
  cn,
  formatDate,
  formatSalary,
  statusTone,
  timeAgo,
  truncate,
} from '../lib/format'

export function OfferDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const offerQuery = useOffer(id)
  const toggleSaved = useToggleSavedOffer()
  const startConversation = useStartConversation()
  const openChat = useUiStore((state) => state.openChat)
  const [applyOpen, setApplyOpen] = useState(false)
  const offer = offerQuery.data

  if (offerQuery.isLoading) return <PageLoader />

  if (offerQuery.isError || !offer) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="Offer not available"
          description="This opportunity may have been removed or is not published yet."
          action={
            <Link to="/jobs" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
              Browse jobs
            </Link>
          }
        />
      </div>
    )
  }

  const isTraining = offer.type === 'TRAINING'
  const isOwner = user && offer.organization && user.organizations?.some((org) => org.id === offer.organization.id)
  const isAdmin = user?.role === 'ADMIN'
  const canSave = user && (user.role === 'CANDIDATE' || isAdmin)
  const canApply = user?.role === 'CANDIDATE' || isAdmin

  async function handleSave() {
    try {
      await toggleSaved.mutateAsync({ offerId: offer.id, saved: Boolean(offer.is_saved) })
      toast.success(offer.is_saved ? 'Removed from saved offers' : 'Offer saved')
    } catch {
      toast.error('Could not update saved offers')
    }
  }

  function handleApply() {
    if (!user) {
      navigate('/login', { state: { from: `/offers/${offer.id}` } })
      return
    }
    setApplyOpen(true)
  }

  async function handleMessageRecruiter() {
    if (!user) {
      navigate('/login', { state: { from: `/offers/${offer.id}` } })
      return
    }

    try {
      const conversation = await startConversation.mutateAsync({ offerId: offer.id })
      openChat(conversation.id)
    } catch {
      toast.error('Could not start a conversation with this recruiter.')
    }
  }

  return (
    <div className="container-page py-8">
      <Link
        to={isTraining ? '/trainings' : '/jobs'}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-brand-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {isTraining ? 'trainings' : 'jobs'}
      </Link>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 bg-gradient-to-br from-slate-50 to-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={isTraining ? 'bg-accent-50 text-accent-700 ring-accent-200' : 'bg-brand-50 text-brand-700 ring-brand-200'}>
                  {isTraining ? 'Training program' : offer.contract_type_label || 'Job'}
                </Badge>
                {offer.work_mode_label ? (
                  <Badge>
                    <Wifi className="h-3 w-3" />
                    {offer.work_mode_label}
                  </Badge>
                ) : null}
                {offer.status !== 'PUBLISHED' ? (
                  <Badge tone={statusTone[offer.status]}>{offer.status_label}</Badge>
                ) : null}
              </div>

              <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{offer.title}</h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
                <Link
                  to={`/jobs?organization_id=${offer.organization?.id}`}
                  className="inline-flex items-center gap-1.5 font-medium hover:text-brand-600"
                >
                  <Building2 className="h-4 w-4 text-slate-400" />
                  {offer.organization?.name}
                </Link>
                {offer.city?.name ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    {offer.city.name}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-slate-400" />
                  Posted {timeAgo(offer.published_at || offer.created_at)}
                </span>
                {offer.applications_count !== undefined ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-slate-400" />
                    {offer.applications_count} applicants
                  </span>
                ) : null}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <p className="rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-200">
                  {isTraining
                    ? offer.training_detail?.provider || 'Training'
                    : formatSalary(offer)}
                </p>
                {offer.experience_label ? (
                  <p className="rounded-xl bg-white px-3.5 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200">
                    {offer.experience_label}
                  </p>
                ) : null}
                {offer.expires_at ? (
                  <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Apply before {formatDate(offer.expires_at)}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="p-6 sm:p-8">
              {offer.summary ? (
                <p className="rounded-xl border-l-4 border-brand-200 bg-brand-50/50 px-4 py-3 text-sm font-medium leading-6 text-slate-700">
                  {offer.summary}
                </p>
              ) : null}

              <section className="mt-7">
                <h2 className="text-lg font-semibold text-slate-900">
                  {isTraining ? 'About the training' : 'About the role'}
                </h2>
                <div className="prose-job mt-3">
                  {(offer.description || 'No description provided for this offer.')
                    .split('\n')
                    .filter((paragraph) => paragraph.trim())
                    .map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                </div>
              </section>

              {offer.skills?.length ? (
                <section className="mt-8">
                  <h2 className="text-lg font-semibold text-slate-900">Skills</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {offer.skills.map((skill) => (
                      <span
                        key={skill.id}
                        className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700"
                      >
                        {skill.name}
                      </span>
                    ))}
                  </div>
                </section>
              ) : null}

              {isTraining && offer.training_detail ? (
                <TrainingDetails detail={offer.training_detail} />
              ) : null}

              <section className="mt-8 border-t border-slate-100 pt-6">
                <h2 className="text-sm font-semibold text-slate-900">Location</h2>
                <p className="mt-2 text-sm text-slate-600">
                  {offer.city?.name ? `${offer.city.name}, Morocco` : 'Morocco'}
                  {offer.work_mode_label ? ` · ${offer.work_mode_label}` : ''}
                </p>
                {offer.organization?.address ? (
                  <p className="mt-1 text-sm text-slate-500">{offer.organization.address}</p>
                ) : null}
              </section>
            </div>
          </div>
        </div>

        <aside className="space-y-5">
          <div className="card p-6 lg:sticky lg:top-24">
            {offer.has_applied ? (
              <div className="rounded-xl bg-emerald-50 p-4 text-center ring-1 ring-emerald-200">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                <p className="mt-2 text-sm font-semibold text-emerald-800">Application sent</p>
                <p className="mt-1 text-xs text-emerald-700">
                  You already applied to this offer. Follow its status from your dashboard.
                </p>
                <Link
                  to="/applications"
                  className="mt-3 inline-flex text-xs font-semibold text-emerald-800 underline"
                >
                  View my applications
                </Link>
              </div>
            ) : canApply ? (
              <button
                type="button"
                onClick={handleApply}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                <Send className="h-4 w-4" />
                {isTraining ? 'Enroll / apply' : 'Apply now'}
              </button>
            ) : user ? (
              <div className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-600 ring-1 ring-slate-200">
                {isOwner || isAdmin ? (
                  <>
                    <p className="font-medium text-slate-800">You manage this offer</p>
                    <Link
                      to={`/recruiter/offers/${offer.id}/edit`}
                      className="mt-2 inline-flex text-sm font-semibold text-brand-600"
                    >
                      Edit offer
                    </Link>
                  </>
                ) : (
                  <p>Only candidate accounts can apply to offers.</p>
                )}
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium text-slate-800">Ready to apply?</p>
                <p className="mt-1 text-xs text-slate-500">Create a free candidate account to apply.</p>
                <Link
                  to="/login"
                  state={{ from: `/offers/${offer.id}` }}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
                >
                  Log in to apply
                </Link>
                <Link
                  to="/register"
                  className="mt-2 inline-flex w-full items-center justify-center rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Create an account
                </Link>
              </div>
            )}

            {canSave ? (
              <button
                type="button"
                onClick={handleSave}
                disabled={toggleSaved.isPending}
                className={cn(
                  'mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition',
                  offer.is_saved
                    ? 'border-brand-200 bg-brand-50 text-brand-700'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50',
                )}
              >
                {offer.is_saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                {offer.is_saved ? 'Saved' : 'Save for later'}
              </button>
            ) : null}

            {user?.role === 'CANDIDATE' ? (
              <button
                type="button"
                onClick={handleMessageRecruiter}
                disabled={startConversation.isPending}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                <MessageSquare className="h-4 w-4" />
                Message recruiter
              </button>
            ) : null}

            {offer.organization ? (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">About the company</p>
                <div className="mt-3 flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-sm font-bold text-brand-700">
                    {offer.organization.name?.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{offer.organization.name}</p>
                    {offer.organization.verified ? (
                      <p className="text-xs font-medium text-emerald-600">Verified company</p>
                    ) : null}
                  </div>
                </div>
                {offer.organization.description ? (
                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    {truncate(offer.organization.description, 220)}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-col gap-2 text-sm">
                  {offer.organization.website ? (
                    <a
                      href={offer.organization.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-brand-600 hover:text-brand-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Visit website
                    </a>
                  ) : null}
                  <Link
                    to={`/jobs?organization_id=${offer.organization.id}`}
                    className="text-xs font-medium text-slate-500 hover:text-brand-600"
                  >
                    See all offers from this company →
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <ApplyModal open={applyOpen} onClose={() => setApplyOpen(false)} offer={offer} />
    </div>
  )
}

function TrainingDetails({ detail }) {
  const items = [
    { label: 'Format', value: detail.format_label },
    { label: 'Level', value: detail.level_label },
    { label: 'Duration', value: detail.duration_hours ? `${detail.duration_hours} hours` : null },
    { label: 'Price', value: detail.is_free ? 'Free' : detail.price ? `${Number(detail.price).toLocaleString()} MAD` : null },
    { label: 'Certificate', value: detail.certificate ? 'Yes, included' : 'Not included' },
    {
      label: 'Dates',
      value:
        detail.start_date && detail.end_date
          ? `${formatDate(detail.start_date)} → ${formatDate(detail.end_date)}`
          : null,
    },
  ].filter((item) => item.value)

  return (
    <section className="mt-8 rounded-2xl border border-accent-200 bg-accent-50/50 p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
        <GraduationCap className="h-5 w-5 text-accent-600" />
        Training information
      </h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.label} className="rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-accent-100">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{item.label}</dt>
            <dd className="mt-0.5 text-sm font-medium text-slate-800">{item.value}</dd>
          </div>
        ))}
      </dl>
      {detail.enrollment_url ? (
        <a
          href={detail.enrollment_url}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-700 hover:text-accent-800"
        >
          More about this training
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      ) : null}
    </section>
  )
}

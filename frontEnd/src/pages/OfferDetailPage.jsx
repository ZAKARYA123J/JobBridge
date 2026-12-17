import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  MessageSquare,
  Send,
  Users,
  Wifi,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Badge } from '../components/ui/Badge'
import { OrganizationLogo } from '../components/ui/OrganizationLogo'
import { PageLoader } from '../components/ui/Spinner'
import { EmptyState } from '../components/ui/EmptyState'
import { ApplyModal } from '../components/offers/ApplyModal'
import { useOffer, useSimilarOffers, useToggleSavedOffer } from '../hooks/useOffers'
import { useRecordRecentlyViewed } from '../hooks/useRecentlyViewed'
import { OfferCard } from '../components/offers/OfferCard'
import { useStartConversation } from '../hooks/useChat'
import { useAuthStore } from '../stores/authStore'
import {
  cn,
  formatDate,
  formatSalary,
  statusTone,
  timeAgo,
  truncate,
} from '../lib/format'
import { enumLabel, statusLabel } from '../lib/enums'

export function OfferDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const offerQuery = useOffer(id)
  const toggleSaved = useToggleSavedOffer()
  const startConversation = useStartConversation()
  const [applyOpen, setApplyOpen] = useState(Boolean(location.state?.applicationVideo))
  const [applicationVideo, setApplicationVideo] = useState(location.state?.applicationVideo ?? null)
  const offer = offerQuery.data
  const similarQuery = useSimilarOffers(offer?.id)
  useRecordRecentlyViewed(offer?.id)

  useEffect(() => {
    if (!location.state?.applicationVideo) return
    // The recording is now held by the form. Drop it from history so a refresh
    // or back navigation cannot reopen the modal with a stale file.
    navigate(location.pathname, { replace: true, state: null })
  }, [location.pathname, location.state, navigate])

  const closeApplyModal = useCallback(() => {
    setApplyOpen(false)
    setApplicationVideo(null)
  }, [])

  if (offerQuery.isLoading) return <PageLoader />

  if (offerQuery.isError || !offer) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title={t('offerDetail.notAvailableTitle')}
          description={t('offerDetail.notAvailableDesc')}
          action={
            <Link to="/jobs" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
              {t('offerDetail.browseJobs')}
            </Link>
          }
        />
      </div>
    )
  }

  const isInternship = offer.type === 'INTERNSHIP'
  const isOwner = user && offer.organization && user.organizations?.some((org) => org.id === offer.organization.id)
  const isAdmin = user?.role === 'ADMIN'
  const canSave = user && user.role === 'CANDIDATE'
  const canApply = user?.role === 'CANDIDATE'

  async function handleSave() {
    try {
      await toggleSaved.mutateAsync({ offerId: offer.id, saved: Boolean(offer.is_saved) })
      toast.success(offer.is_saved ? t('offerCard.removedToast') : t('offerCard.savedToast'))
    } catch {
      toast.error(t('offerCard.saveError'))
    }
  }

  function handleApply() {
    if (!user) {
      navigate('/login', { state: { from: `/offers/${offer.id}` } })
      return
    }
    navigate(`/offers/${offer.id}/record-video`)
  }

  async function handleMessageRecruiter() {
    if (!user) {
      navigate('/login', { state: { from: `/offers/${offer.id}` } })
      return
    }

    try {
      const conversation = await startConversation.mutateAsync({ offerId: offer.id })
      navigate(`/messages/${conversation.id}`)
    } catch {
      toast.error(t('offerDetail.startConversationError'))
    }
  }

  return (
    <div className="container-page py-8">
      <Link
        to={isInternship ? '/internships' : '/jobs'}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-brand-600"
      >
        <ArrowLeft className="h-4 w-4" />
        {isInternship ? t('offerDetail.backToInternships') : t('offerDetail.backToJobs')}
      </Link>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 bg-gradient-to-br from-slate-50 to-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={isInternship ? 'bg-accent-50 text-accent-700 ring-accent-200' : 'bg-brand-50 text-brand-700 ring-brand-200'}>
                  {isInternship
                    ? enumLabel(t, 'offerType', offer.type, offer.type_label) || t('offerDetail.internship')
                    : enumLabel(t, 'contractType', offer.contract_type, offer.contract_type_label) ||
                      t('offerDetail.job')}
                </Badge>
                {offer.work_mode ? (
                  <Badge>
                    <Wifi className="h-3 w-3" />
                    {enumLabel(t, 'workMode', offer.work_mode, offer.work_mode_label)}
                  </Badge>
                ) : null}
                {offer.internship_category ? (
                  <Badge>
                    {enumLabel(t, 'internshipCategory', offer.internship_category, offer.internship_category_label)}
                  </Badge>
                ) : null}
                {offer.education_level ? (
                  <Badge>{enumLabel(t, 'educationLevel', offer.education_level, offer.education_level_label)}</Badge>
                ) : null}
                {offer.is_paid !== null && offer.is_paid !== undefined ? (
                  <Badge tone={offer.is_paid ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-200'}>
                    {offer.is_paid ? t('offerDetail.paid') : t('offerDetail.unpaid')}
                  </Badge>
                ) : null}
                {offer.status !== 'PUBLISHED' ? (
                  <Badge tone={statusTone[offer.status]}>
                    {statusLabel(t, offer.status, offer.status_label)}
                  </Badge>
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
                  {t('offerDetail.posted', { time: timeAgo(offer.published_at || offer.created_at) })}
                </span>
                {offer.applications_count !== undefined ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-slate-400" />
                    {t('offerDetail.applicants', { count: offer.applications_count })}
                  </span>
                ) : null}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <p className="rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-200">
                  {formatSalary(offer)}
                </p>
                {offer.experience ? (
                  <p className="rounded-xl bg-white px-3.5 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200">
                    {enumLabel(t, 'experienceLevel', offer.experience, offer.experience_label)}
                  </p>
                ) : null}
                {offer.start_date ? (
                  <p className="rounded-xl bg-white px-3.5 py-2 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                    {t('offerDetail.startDate')}: {formatDate(offer.start_date)}
                  </p>
                ) : null}
                {offer.expires_at ? (
                  <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <CalendarClock className="h-3.5 w-3.5" />
                    {t('offerDetail.applyBefore', { date: formatDate(offer.expires_at) })}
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
                  {isInternship ? t('offerDetail.aboutInternship') : t('offerDetail.aboutRole')}
                </h2>
                <div className="prose-job mt-3">
                  {(offer.description || t('offerDetail.noDescription'))
                    .split('\n')
                    .filter((paragraph) => paragraph.trim())
                    .map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                </div>
              </section>

              {offer.skills?.length ? (
                <section className="mt-8">
                  <h2 className="text-lg font-semibold text-slate-900">{t('offerDetail.skills')}</h2>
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

              <section className="mt-8 border-t border-slate-100 pt-6">
                <h2 className="text-sm font-semibold text-slate-900">{t('offerDetail.location')}</h2>
                <p className="mt-2 text-sm text-slate-600">
                  {offer.city?.name ? `${offer.city.name}, ${t('common.morocco')}` : t('common.morocco')}
                  {offer.work_mode ? ` · ${enumLabel(t, 'workMode', offer.work_mode, offer.work_mode_label)}` : ''}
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
                <p className="mt-2 text-sm font-semibold text-emerald-800">{t('offerDetail.applicationSent')}</p>
                <p className="mt-1 text-xs text-emerald-700">
                  {t('offerDetail.alreadyApplied')}
                </p>
                <Link
                  to="/applications"
                  className="mt-3 inline-flex text-xs font-semibold text-emerald-800 underline"
                >
                  {t('offerDetail.viewApplications')}
                </Link>
              </div>
            ) : canApply ? (
              <button
                type="button"
                onClick={handleApply}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                <Send className="h-4 w-4" />
                {t('offerDetail.applyNow')}
              </button>
            ) : user ? (
              <div className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-600 ring-1 ring-slate-200">
                {isOwner || isAdmin ? (
                  <>
                    <p className="font-medium text-slate-800">{t('offerDetail.youManage')}</p>
                    <Link
                      to={`/recruiter/offers/${offer.id}/edit`}
                      className="mt-2 inline-flex text-sm font-semibold text-brand-600"
                    >
                      {t('offerDetail.editOffer')}
                    </Link>
                  </>
                ) : (
                  <p>{t('offerDetail.onlyCandidates')}</p>
                )}
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium text-slate-800">{t('offerDetail.readyToApply')}</p>
                <p className="mt-1 text-xs text-slate-500">{t('offerDetail.createFree')}</p>
                <Link
                  to="/login"
                  state={{ from: `/offers/${offer.id}` }}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
                >
                  {t('offerDetail.loginToApply')}
                </Link>
                <Link
                  to="/register"
                  className="mt-2 inline-flex w-full items-center justify-center rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  {t('offerDetail.createAccount')}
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
                {offer.is_saved ? t('offerDetail.saved') : t('offerDetail.saveForLater')}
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
                {t('offerDetail.messageRecruiter')}
              </button>
            ) : null}

            {offer.organization ? (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t('offerDetail.aboutCompany')}</p>
                <div className="mt-3 flex items-start gap-3">
                  <OrganizationLogo
                    organization={offer.organization}
                    name={offer.organization.name}
                    alt={offer.organization.name}
                    className="h-11 w-11 text-sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{offer.organization.name}</p>
                    {offer.organization.verified ? (
                      <p className="text-xs font-medium text-emerald-600">{t('offerDetail.verifiedCompany')}</p>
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
                      {t('offerDetail.visitWebsite')}
                    </a>
                  ) : null}
                  <Link
                    to={`/companies/${offer.organization.id}`}
                    className="text-xs font-medium text-brand-600 hover:text-brand-700"
                  >
                    {t('companies.viewCompany')}
                  </Link>
                  <Link
                    to={`/jobs?organization_id=${offer.organization.id}`}
                    className="text-xs font-medium text-slate-500 hover:text-brand-600"
                  >
                    {t('offerDetail.seeAllOffers')}
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {similarQuery.data?.length ? (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-slate-900">{t('offerDetail.similarTitle')}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {similarQuery.data.map((similar) => (
              <OfferCard key={similar.id} offer={similar} />
            ))}
          </div>
        </section>
      ) : null}

      <ApplyModal open={applyOpen} initialVideo={applicationVideo} onClose={closeApplyModal} offer={offer} />
    </div>
  )
}

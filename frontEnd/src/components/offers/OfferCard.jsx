import { Link } from 'react-router-dom'
import { Bookmark, BookmarkCheck, Clock, MapPin, Wifi } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Badge } from '../ui/Badge'
import { OrganizationLogo } from '../ui/OrganizationLogo'
import { useAuthStore } from '../../stores/authStore'
import { useToggleSavedOffer } from '../../hooks/useOffers'
import { cn, formatSalary, timeAgo } from '../../lib/format'
import { enumLabel, statusLabel } from '../../lib/enums'

export function OfferCard({ offer, className, actions = null }) {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const toggleSaved = useToggleSavedOffer()
  const isInternship = offer.type === 'INTERNSHIP'
  const canSave = user && (user.role === 'CANDIDATE' || user.role === 'ADMIN')

  async function handleSave(event) {
    event.preventDefault()
    event.stopPropagation()
    try {
      await toggleSaved.mutateAsync({ offerId: offer.id, saved: Boolean(offer.is_saved) })
      toast.success(offer.is_saved ? t('offerCard.removedToast') : t('offerCard.savedToast'))
    } catch {
      toast.error(t('offerCard.saveError'))
    }
  }

  return (
    <article
      className={cn(
        'card group relative flex h-full flex-col p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={isInternship ? 'bg-accent-50 text-accent-700 ring-accent-200' : 'bg-brand-50 text-brand-700 ring-brand-200'}>
            {isInternship
              ? enumLabel(t, 'offerType', offer.type, offer.type_label) || t('offerCard.internship')
              : enumLabel(t, 'contractType', offer.contract_type, offer.contract_type_label) || t('offerCard.job')}
          </Badge>
          {offer.work_mode ? (
            <Badge>
              <Wifi className="h-3 w-3" />
              {enumLabel(t, 'workMode', offer.work_mode, offer.work_mode_label)}
            </Badge>
          ) : null}
          {offer.status && offer.status !== 'PUBLISHED' ? (
            <Badge tone="bg-amber-50 text-amber-700 ring-amber-200">
              {statusLabel(t, offer.status, offer.status_label)}
            </Badge>
          ) : null}
        </div>

        {canSave ? (
          <button
            type="button"
            onClick={handleSave}
            disabled={toggleSaved.isPending}
            aria-label={offer.is_saved ? t('offerCard.removeSaved') : t('offerCard.saveOffer')}
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition',
              offer.is_saved
                ? 'border-brand-200 bg-brand-50 text-brand-600'
                : 'border-slate-200 text-slate-400 hover:border-brand-200 hover:text-brand-600',
            )}
          >
            {offer.is_saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
          </button>
        ) : null}
      </div>

      <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900">
        <Link to={`/offers/${offer.id}`} className="transition hover:text-brand-600">
          {offer.title}
        </Link>
      </h3>

      <div className="mt-3 flex items-center gap-2.5">
        <OrganizationLogo
          organization={offer.organization}
          name={offer.organization?.name || t('offerCard.partner')}
          alt={offer.organization?.name || t('offerCard.partner')}
          className="h-9 w-9 text-xs"
        />
        <span className="truncate text-sm font-medium text-slate-600">
          {offer.organization?.name || t('offerCard.partner')}
        </span>
      </div>

      {offer.summary ? (
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-500">{offer.summary}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
        {offer.city?.name ? (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            {offer.city.name}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          {timeAgo(offer.published_at || offer.created_at)}
        </span>
        {offer.experience ? <span>{enumLabel(t, 'experienceLevel', offer.experience, offer.experience_label)}</span> : null}
      </div>

      {offer.skills?.length ? (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {offer.skills.slice(0, 4).map((skill) => (
            <span key={skill.id} className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
              {skill.name}
            </span>
          ))}
          {offer.skills.length > 4 ? (
            <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500">
              +{offer.skills.length - 4}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <p className="text-sm font-semibold text-slate-800">{formatSalary(offer)}</p>
        {actions ?? (
          <Link
            to={`/offers/${offer.id}`}
            className="text-sm font-semibold text-brand-600 transition hover:text-brand-700"
          >
            {t('offerCard.viewDetails')}
          </Link>
        )}
      </div>
    </article>
  )
}

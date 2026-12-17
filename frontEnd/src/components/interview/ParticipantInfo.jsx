import { useTranslation } from 'react-i18next'
import { UserRound } from 'lucide-react'
import { cn, initials } from '../../lib/format'

export function ParticipantInfo({ participant, isSelf = false, compact = false, className = '' }) {
  const { t } = useTranslation()
  const name = participant?.name || t('videoInterview.unknownParticipant', { defaultValue: 'Participant' })
  const role = participant?.role
  const roleLabel = role
    ? t(`videoInterview.roles.${role}`, { defaultValue: role })
    : ''
  const connected = participant?.connected !== false

  if (compact) {
    return (
      <div className={cn('flex min-w-0 items-center gap-2', className)}>
        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-xs font-bold text-brand-100">
          {initials(name) || <UserRound className="h-4 w-4" />}
          <span
            className={cn(
              'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-900',
              connected ? 'bg-emerald-400' : 'bg-slate-500',
            )}
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-semibold text-white">
            {name}
            {isSelf ? <span className="ml-1 text-[10px] font-normal text-slate-400">({t('videoInterview.you', { defaultValue: 'You' })})</span> : null}
          </span>
          <span className="block truncate text-[10px] text-slate-400">{roleLabel}</span>
        </span>
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-3 rounded-xl bg-slate-900/90 p-3 ring-1 ring-white/10 backdrop-blur', className)}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-sm font-bold text-brand-100">
        {initials(name) || <UserRound className="h-4 w-4" />}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-white">
          {name}
          {isSelf ? <span className="ml-1.5 text-[11px] font-normal text-slate-400">({t('videoInterview.you', { defaultValue: 'You' })})</span> : null}
        </p>
        <p className="text-[11px] text-slate-400">{roleLabel}</p>
      </div>
    </div>
  )
}

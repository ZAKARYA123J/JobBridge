import { useTranslation } from 'react-i18next'
import { Activity, RefreshCw, Signal, WifiOff } from 'lucide-react'
import { cn } from '../../lib/format'

const STATUS_TONES = {
  joined: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
  connecting: 'bg-sky-500/15 text-sky-300 ring-sky-400/30',
  requesting_media: 'bg-sky-500/15 text-sky-300 ring-sky-400/30',
  reconnecting: 'bg-amber-500/15 text-amber-300 ring-amber-400/30',
  disconnected: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
  ended: 'bg-slate-500/15 text-slate-300 ring-slate-400/30',
  replaced: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
  idle: 'bg-slate-500/15 text-slate-300 ring-slate-400/30',
}

const QUALITY_TONES = {
  good: 'bg-emerald-400',
  fair: 'bg-amber-400',
  poor: 'bg-rose-500',
  unknown: 'bg-slate-500',
}

export function ConnectionStatus({ status, quality = 'unknown', reconnectAttempt = 0, rttMs = null, className = '' }) {
  const { t } = useTranslation()
  const tone = STATUS_TONES[status] || STATUS_TONES.idle
  const qualityKey = ['good', 'fair', 'poor'].includes(quality) ? quality : 'unknown'
  const label = t(`videoInterview.connectionStatus.${status}`, {
    defaultValue: status?.replaceAll('_', ' ') || 'idle',
  })
  const qualityLabel = t(`videoInterview.quality.${qualityKey}`, { defaultValue: qualityKey })
  const Icon = status === 'reconnecting' ? RefreshCw : status === 'disconnected' || status === 'replaced' ? WifiOff : Activity

  return (
    <div className={cn('inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1', tone, className)}>
      <Icon className={cn('h-3.5 w-3.5', status === 'reconnecting' && 'animate-spin')} aria-hidden="true" />
      <span>
        {label}
        {status === 'reconnecting' && reconnectAttempt ? ` (${reconnectAttempt})` : ''}
      </span>
      {status === 'joined' ? (
        <span className="inline-flex items-center gap-1 border-l border-white/10 pl-2 text-white/70">
          <span className={cn('h-2 w-2 rounded-full', QUALITY_TONES[qualityKey])} aria-hidden="true" />
          <Signal className="h-3 w-3" aria-hidden="true" />
          {qualityLabel}
          {rttMs !== null ? <span className="font-mono">{rttMs}ms</span> : null}
        </span>
      ) : null}
    </div>
  )
}

import { useEffect, useRef } from 'react'
import { Loader2, Monitor, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn, initials } from '../../lib/format'

export function RemoteVideo({
  stream,
  participant,
  screenShare = false,
  audioOutputId = null,
  status = 'joined',
  className = '',
}) {
  const { t } = useTranslation()
  const videoRef = useRef(null)
  const participantName = participant?.name || t('videoInterview.waitingParticipantShort', { defaultValue: 'Participant' })
  const connected = participant?.connected !== false
  const hasVideo = Boolean(stream && stream.getVideoTracks().some((track) => track.readyState === 'live'))

  useEffect(() => {
    const element = videoRef.current
    if (!element) return undefined
    if (element.srcObject !== stream) {
      element.srcObject = stream || null
    }
    if (stream) {
      element.play().catch(() => {})
    }
    return () => {
      if (element.srcObject === stream) element.srcObject = null
    }
  }, [stream])

  useEffect(() => {
    const element = videoRef.current
    if (!element || !audioOutputId || typeof element.setSinkId !== 'function') return
    element.setSinkId(audioOutputId).catch(() => {})
  }, [audioOutputId, stream])

  return (
    <div className={cn('relative flex h-full w-full items-center justify-center overflow-hidden bg-slate-900', className)}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={cn('h-full w-full object-contain', !stream && 'hidden')}
        aria-label={t('videoInterview.remoteVideo', { defaultValue: 'Remote participant video' })}
      />
      {!stream || !hasVideo ? (
        <div className="flex flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-800 text-2xl font-bold text-slate-200 ring-1 ring-white/10">
            {initials(participantName) || <UserRound className="h-8 w-8" />}
          </span>
          <div>
            <p className="text-base font-semibold text-white">{participantName}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-400">
              {status === 'reconnecting' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t('videoInterview.reconnecting', { defaultValue: 'Reconnecting…' })}
                </>
              ) : connected === false ? (
                t('videoInterview.peerDisconnected', { defaultValue: 'Participant disconnected' })
              ) : status === 'joining' || status === 'connecting' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t('videoInterview.connecting', { defaultValue: 'Connecting…' })}
                </>
              ) : (
                t('videoInterview.waitingForVideo', { defaultValue: 'Waiting for participant video…' })
              )}
            </p>
          </div>
        </div>
      ) : null}
      {screenShare ? (
        <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-2 py-1 text-[11px] font-semibold text-white shadow-lg">
          <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
          {t('videoInterview.screenShareViewing', { defaultValue: 'Screen sharing' })}
        </div>
      ) : null}
      {stream ? (
        <span className="absolute bottom-3 left-3 max-w-[70%] truncate rounded-md bg-slate-950/70 px-2 py-1 text-[11px] font-semibold text-white">
          {participantName}
        </span>
      ) : null}
    </div>
  )
}

import { useEffect, useRef } from 'react'
import { Monitor, Square } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function ScreenShareView({ active, stream, isLocal = false, participantName = '', onStop }) {
  const { t } = useTranslation()
  const videoRef = useRef(null)

  useEffect(() => {
    const element = videoRef.current
    if (!element) return undefined
    element.srcObject = stream || null
    if (stream) element.play().catch(() => {})
    return () => {
      element.srcObject = null
    }
  }, [stream, active])

  if (!active) return null

  if (isLocal && stream) {
    return (
      <div className="overflow-hidden rounded-xl border border-brand-400/40 bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
            <Monitor className="h-3.5 w-3.5 text-brand-300" />
            {t('videoInterview.screenSharePresenting', { defaultValue: 'You are sharing your screen' })}
          </p>
          {onStop ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-rose-700"
            >
              <Square className="h-3 w-3" />
              {t('videoInterview.stopSharing', { defaultValue: 'Stop' })}
            </button>
          ) : null}
        </div>
        <video ref={videoRef} muted autoPlay playsInline className="aspect-video w-full bg-black object-contain" />
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 rounded-xl border border-brand-400/30 bg-brand-500/10 px-3 py-2 text-xs text-brand-100">
      <Monitor className="h-4 w-4" />
      {t('videoInterview.screenShareViewingBy', {
        name: participantName,
        defaultValue: '{{name}} is sharing a screen',
      })}
    </div>
  )
}

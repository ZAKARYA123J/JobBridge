import { useEffect, useRef } from 'react'
import { VideoOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/format'

export function LocalVideo({ stream, muted = true, mirrored = true, cameraEnabled = true, className = '', label = '' }) {
  const { t } = useTranslation()
  const videoRef = useRef(null)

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

  return (
    <div className={cn('relative overflow-hidden bg-slate-900', className)}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className={cn('h-full w-full object-cover', mirrored && 'scale-x-[-1]', !cameraEnabled && 'opacity-0')}
        aria-label={label || t('videoInterview.localVideo', { defaultValue: 'Your video' })}
      />
      {!stream || !cameraEnabled ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-slate-400">
          <VideoOff className="h-5 w-5" aria-hidden="true" />
          <span className="text-[10px] font-medium">{t('videoInterview.cameraOff', { defaultValue: 'Camera off' })}</span>
        </div>
      ) : null}
      {label ? (
        <span className="absolute bottom-2 left-2 max-w-[75%] truncate rounded-md bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold text-white">
          {label}
        </span>
      ) : null}
    </div>
  )
}

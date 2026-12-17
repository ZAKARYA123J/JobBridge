import { useEffect, useState } from 'react'
import { Loader2, VideoOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { api } from '../../lib/api'
import { cn } from '../../lib/format'

/**
 * Fetches a private video through the authenticated API and plays it from a
 * short-lived blob URL so no public storage URL is exposed in the browser.
 */
export function SecureVideo({ url, className = '', ariaLabel }) {
  const { t } = useTranslation()
  const [objectUrl, setObjectUrl] = useState('')
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    if (!url) {
      setStatus('error')
      return undefined
    }

    let cancelled = false
    let createdUrl = ''
    setStatus('loading')
    setObjectUrl('')

    api
      .get(url, { responseType: 'blob' })
      .then((response) => {
        if (cancelled) return
        createdUrl = window.URL.createObjectURL(new Blob([response.data], { type: response.data.type || 'video/webm' }))
        setObjectUrl(createdUrl)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
      if (createdUrl) window.URL.revokeObjectURL(createdUrl)
    }
  }, [url])

  if (status === 'loading') {
    return (
      <div className={cn('flex aspect-video items-center justify-center rounded-xl bg-slate-900 text-xs text-slate-300', className)}>
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        {t('common.loadingVideo', { defaultValue: 'Loading video…' })}
      </div>
    )
  }

  if (status === 'error' || !objectUrl) {
    return (
      <div className={cn('flex aspect-video flex-col items-center justify-center gap-2 rounded-xl bg-slate-900 text-xs text-slate-300', className)}>
        <VideoOff className="h-5 w-5" />
        {t('common.videoUnavailable', { defaultValue: 'Video unavailable' })}
      </div>
    )
  }

  return (
    <video
      src={objectUrl}
      controls
      playsInline
      preload="metadata"
      className={cn('w-full rounded-xl bg-slate-900', className)}
      aria-label={ariaLabel}
    />
  )
}

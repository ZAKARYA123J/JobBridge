import { useEffect, useRef, useState } from 'react'
import { Camera, Circle, CircleStop, Pause, Play, RotateCcw, Trash2, Video } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const MAX_SECONDS = 60
const START_DELAY_SECONDS = 3

function describeError(error, t) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return t('videoRecorder.permissionDenied')
  if (error?.name === 'NotFoundError') return t('videoRecorder.noDevice')
  return t('videoRecorder.error')
}

function preferredMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''
  return [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ].find((type) => MediaRecorder.isTypeSupported(type)) || ''
}

export function VideoRecorder({ video, onVideoChange }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState('idle')
  const [remaining, setRemaining] = useState(MAX_SECONDS)
  const [error, setError] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [hasStream, setHasStream] = useState(false)
  const [startCountdown, setStartCountdown] = useState(null)
  const livePreviewRef = useRef(null)
  const streamRef = useRef(null)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const countdownTimerRef = useRef(null)
  const elapsedRef = useRef(0)
  const previewUrlRef = useRef('')

  function clearTimer() {
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
  }

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }

  function clearRecordedVideo() {
    clearPreview()
    chunksRef.current = []
    elapsedRef.current = 0
    setRemaining(MAX_SECONDS)
    setStatus('ready')
    setError('')
    onVideoChange(null)
  }

  function releaseVideo() {
    cancelStartCountdown()
    stopStream()
    setHasStream(false)
    clearRecordedVideo()
    setStatus('idle')
  }

  function clearPreview() {
    if (previewUrlRef.current) window.URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = ''
    setPreviewUrl('')
  }

  function cancelStartCountdown() {
    window.clearInterval(countdownTimerRef.current)
    countdownTimerRef.current = null
    setStartCountdown(null)
  }

  async function enableCamera() {
    setError('')

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t('videoRecorder.unsupported'))
      return
    }

    try {
      stopStream()
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      streamRef.current = stream
      setHasStream(true)
      setStatus('ready')
    } catch (cameraError) {
      stopStream()
      setHasStream(false)
      setStatus('idle')
      console.error('Camera access failed:', cameraError)
      setError(describeError(cameraError, t))
    }
  }

  function prepareRecording() {
    if (!streamRef.current) return
    cancelStartCountdown()
    setError('')

    let timeLeft = START_DELAY_SECONDS
    setStartCountdown(timeLeft)
    const timer = window.setInterval(() => {
      timeLeft -= 1
      if (timeLeft <= 0) {
        window.clearInterval(timer)
        countdownTimerRef.current = null
        setStartCountdown(null)
        startRecording()
        return
      }
      setStartCountdown(timeLeft)
    }, 1000)
    countdownTimerRef.current = timer
  }

  useEffect(() => {
    if (status !== 'recording') {
      clearTimer()
      return undefined
    }

    timerRef.current = window.setInterval(() => {
      const elapsed = elapsedRef.current + 1
      elapsedRef.current = elapsed
      const timeLeft = Math.max(0, MAX_SECONDS - elapsed)
      setRemaining(timeLeft)

      if (timeLeft === 0) {
        clearTimer()
        stopRecording()
      }
    }, 1000)

    return clearTimer
  }, [status])

  useEffect(() => {
    if (!hasStream || previewUrl || !streamRef.current || !livePreviewRef.current) return
    livePreviewRef.current.srcObject = streamRef.current
    livePreviewRef.current.play().catch(() => {})
  }, [hasStream, previewUrl])

  useEffect(() => () => {
    clearTimer()
    window.clearInterval(countdownTimerRef.current)
    stopStream()
    if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop()
    if (previewUrlRef.current) window.URL.revokeObjectURL(previewUrlRef.current)
  }, [])

  async function startRecording() {
    setError('')

    if (typeof MediaRecorder === 'undefined') {
      setError(t('videoRecorder.unsupported'))
      return
    }

    let stream = streamRef.current
    const isLive = stream?.getTracks().some((track) => track.readyState === 'live')
    if (!isLive) {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(t('videoRecorder.unsupported'))
        return
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      } catch (recordingError) {
        stopStream()
        setHasStream(false)
        setStatus('idle')
        console.error('Video recording failed to start:', recordingError)
        setError(describeError(recordingError, t))
        return
      }
      streamRef.current = stream
      setHasStream(true)
    }

    try {
      const mimeType = preferredMimeType()
      let recorder
      try {
        recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      } catch {
        recorder = new MediaRecorder(stream)
      }
      recorderRef.current = recorder
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const type = recorder.mimeType || 'video/webm'
        const blob = new Blob(chunksRef.current, { type })

        if (!blob.size) {
          setError(t('videoRecorder.emptyRecording'))
          setStatus('ready')
          return
        }

        const extension = type.includes('mp4') ? 'mp4' : 'webm'
        const file = new File([blob], `intro-video.${extension}`, { type })
        clearPreview()
        previewUrlRef.current = window.URL.createObjectURL(blob)
        setPreviewUrl(previewUrlRef.current)
        onVideoChange(file)
        setStatus('recorded')
      }

      recorder.start(1000)
      elapsedRef.current = 0
      setRemaining(MAX_SECONDS)
      setStatus('recording')
    } catch (recordingError) {
      stopStream()
      setHasStream(false)
      setStatus('idle')
      console.error('Video recording failed to start:', recordingError)
      setError(describeError(recordingError, t))
    }
  }

  function pauseRecording() {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.pause()
      setStatus('paused')
    }
  }

  function resumeRecording() {
    if (recorderRef.current?.state === 'paused') {
      recorderRef.current.resume()
      setStatus('recording')
    }
  }

  function stopRecording() {
    clearTimer()
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    } else {
      stopStream()
      setHasStream(false)
      setStatus((current) => (current === 'idle' ? current : 'recorded'))
    }
  }

  function recordAgain() {
    clearRecordedVideo()
    prepareRecording()
  }

  const isRecording = status === 'recording'
  const isPaused = status === 'paused'
  const isActive = isRecording || isPaused
  const statusLabel = startCountdown !== null
    ? t('videoRecorder.getReady')
    : isRecording
      ? t('videoRecorder.recording', { seconds: remaining })
      : isPaused
        ? t('videoRecorder.paused', { seconds: remaining })
        : video
          ? t('videoRecorder.recorded')
          : hasStream
            ? t('videoRecorder.ready', { seconds: MAX_SECONDS })
            : t('videoRecorder.cameraOff')
  const statusTone = isRecording
    ? 'bg-rose-50 text-rose-700'
    : isPaused
      ? 'bg-amber-50 text-amber-700'
      : hasStream
        ? 'bg-emerald-50 text-emerald-700'
        : 'bg-slate-100 text-slate-600'

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t('videoRecorder.title')}</h2>
          <p className="mt-1 text-sm text-slate-500">{t('videoRecorder.hint', { seconds: MAX_SECONDS })}</p>
        </div>
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums ${statusTone}`}>
          {isRecording ? <Circle className="h-2.5 w-2.5 animate-pulse fill-current" /> : null}
          {statusLabel}
        </span>
      </div>

      {isActive ? (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
          <div
            className="h-full rounded-full bg-rose-500 transition-[width] duration-500 ease-linear"
            style={{ width: `${((MAX_SECONDS - remaining) / MAX_SECONDS) * 100}%` }}
          />
        </div>
      ) : null}

      <div className="relative mt-5 overflow-hidden rounded-2xl bg-slate-950 shadow-sm">
        {previewUrl ? (
          <video src={previewUrl} controls autoPlay playsInline className="aspect-video max-h-[65vh] w-full bg-black object-contain" aria-label={t('videoRecorder.previewLabel')} />
        ) : (
          <video ref={livePreviewRef} autoPlay muted playsInline className={`aspect-video max-h-[65vh] w-full bg-black object-cover ${hasStream ? '' : 'hidden'}`} aria-label={t('videoRecorder.cameraPreview')} />
        )}
        {!previewUrl && !hasStream ? (
          <div className="flex aspect-video flex-col items-center justify-center gap-3 px-6 text-center text-white">
            <Video className="h-12 w-12 text-slate-400" />
            <p className="text-sm text-slate-300">{t('videoRecorder.cameraPlaceholder')}</p>
            <p className="max-w-sm text-xs text-slate-400">{t('videoRecorder.permissionHint')}</p>
          </div>
        ) : null}
        {startCountdown !== null ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/70 text-white" role="status">
            <span className="text-6xl font-bold tabular-nums">{startCountdown}</span>
            <span className="text-sm text-slate-200">{t('videoRecorder.getReady')}</span>
          </div>
        ) : null}
      </div>

      {error ? <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p> : null}

      {startCountdown !== null ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3">
          <p className="text-sm font-medium text-brand-800">{t('videoRecorder.startingIn', { seconds: startCountdown })}</p>
          <button type="button" onClick={cancelStartCountdown} className="rounded-lg px-2 py-1 text-sm font-semibold text-brand-700 underline hover:text-brand-900">
            {t('videoRecorder.cancelStart')}
          </button>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {!hasStream && !isActive && !video && startCountdown === null ? (
          <button type="button" onClick={enableCamera} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            <Camera className="h-4 w-4" />{t('videoRecorder.enableCamera')}
          </button>
        ) : null}
        {hasStream && !isActive && !video && startCountdown === null ? (
          <button type="button" onClick={prepareRecording} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            <Video className="h-4 w-4" />{t('videoRecorder.start')}
          </button>
        ) : null}
        {isRecording ? (
          <button type="button" onClick={pauseRecording} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Pause className="h-4 w-4" />{t('videoRecorder.pause')}
          </button>
        ) : null}
        {isPaused ? (
          <button type="button" onClick={resumeRecording} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            <Play className="h-4 w-4" />{t('videoRecorder.resume')}
          </button>
        ) : null}
        {isActive ? (
          <button type="button" onClick={stopRecording} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700">
            <CircleStop className="h-4 w-4" />{t('videoRecorder.stop')}
          </button>
        ) : null}
        {video && !isActive ? (
          <button type="button" onClick={recordAgain} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <RotateCcw className="h-4 w-4" />{t('videoRecorder.recordAgain')}
          </button>
        ) : null}
        {video && !isActive ? (
          <button type="button" onClick={releaseVideo} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Trash2 className="h-4 w-4" />{t('videoRecorder.remove')}
          </button>
        ) : null}
      </div>
    </div>
  )
}

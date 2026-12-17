import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Building2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { VideoRecorder } from '../components/applications/VideoRecorder'
import { EmptyState } from '../components/ui/EmptyState'
import { PageLoader } from '../components/ui/Spinner'
import { useOffer } from '../hooks/useOffers'

const HANDOFF_SECONDS = 3

export function CandidateVideoRecordingPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const navigate = useNavigate()
  const offerQuery = useOffer(id)
  const [video, setVideo] = useState(null)
  const [handoffSeconds, setHandoffSeconds] = useState(null)
  const handoffTimerRef = useRef(null)
  const offer = offerQuery.data

  useEffect(() => {
    if (!video || !offer?.id) return undefined

    let timeLeft = HANDOFF_SECONDS
    const timer = window.setInterval(() => {
      timeLeft -= 1
      if (timeLeft <= 0) {
        window.clearInterval(timer)
        navigate(`/offers/${offer.id}`, { state: { applicationVideo: video } })
        return
      }
      setHandoffSeconds(timeLeft)
    }, 1000)
    handoffTimerRef.current = timer

    return () => {
      window.clearInterval(timer)
      handoffTimerRef.current = null
    }
  }, [video, offer?.id, navigate])

  if (offerQuery.isLoading) return <PageLoader />

  if (offerQuery.isError || !offer) {
    return (
      <div className="container-page py-16">
        <EmptyState title={t('videoRecorder.offerUnavailable')} description={t('videoRecorder.offerUnavailableDescription')} />
      </div>
    )
  }

  function cancelHandoff() {
    window.clearInterval(handoffTimerRef.current)
    handoffTimerRef.current = null
    setHandoffSeconds(null)
  }

  function handleVideoChange(nextVideo) {
    setVideo(nextVideo)
    setHandoffSeconds(nextVideo ? HANDOFF_SECONDS : null)
  }

  function continueToApplication() {
    if (!video) {
      toast.error(t('videoRecorder.recordFirst'))
      return
    }
    cancelHandoff()
    navigate(`/offers/${offer.id}`, { state: { applicationVideo: video } })
  }

  return (
    <div className="container-page max-w-5xl py-8">
      <Link to={`/offers/${offer.id}`} className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" />{t('videoRecorder.backToOffer')}
      </Link>

      <div className="mt-5 rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-5 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{t('videoRecorder.pageEyebrow')}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{t('videoRecorder.pageTitle')}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{t('videoRecorder.pageDescription')}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-slate-700">
          <span className="inline-flex items-center gap-2"><Building2 className="h-4 w-4 text-slate-400" />{offer.organization?.name}</span>
          <span>{offer.title}</span>
        </div>
      </div>

      <section className="card mt-5 p-5 sm:p-7">
        <VideoRecorder video={video} onVideoChange={handleVideoChange} />
      </section>

      {handoffSeconds !== null ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <p className="text-sm font-medium text-emerald-800" role="status">
            {t('videoRecorder.autoContinue', { seconds: handoffSeconds })}
          </p>
          <button type="button" onClick={cancelHandoff} className="rounded-lg px-2 py-1 text-sm font-semibold text-emerald-700 underline hover:text-emerald-900">
            {t('videoRecorder.cancelAutoContinue')}
          </button>
        </div>
      ) : null}

      <div className="mt-5 flex flex-col-reverse justify-between gap-3 sm:flex-row">
        <Link to={`/offers/${offer.id}`} className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          {t('videoRecorder.backToOffer')}
        </Link>
        <button type="button" onClick={continueToApplication} disabled={!video} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">
          {t('videoRecorder.continueToApplication')}<ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

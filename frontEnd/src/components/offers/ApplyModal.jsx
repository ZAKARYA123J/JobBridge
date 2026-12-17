import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileCheck2, Send } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Modal } from '../ui/Modal'
import { useApplyToOffer } from '../../hooks/useApplications'
import { useProfile } from '../../hooks/useProfile'
import { getErrorMessage } from '../../lib/api'

export function ApplyModal({ open, onClose, offer, initialVideo = null }) {
  const { t } = useTranslation()
  const profileQuery = useProfile()
  const hasSavedCv = Boolean(profileQuery.data?.has_default_cv)
  const [coverLetter, setCoverLetter] = useState('')
  const [video, setVideo] = useState(initialVideo)
  const submittingRef = useRef(false)
  const apply = useApplyToOffer()

  function resetAndClose() {
    setCoverLetter('')
    setVideo(null)
    onClose()
  }

  function handleClose() {
    if (submittingRef.current) return
    resetAndClose()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submittingRef.current) return
    if (!hasSavedCv) {
      toast.error(t('apply.noSavedCv'))
      return
    }
    if (!video) {
      toast.error(t('apply.noVideo'))
      return
    }

    submittingRef.current = true
    try {
      await apply.mutateAsync({
        offerId: offer.id,
        coverLetter,
        video,
      })
      toast.success(t('apply.success'))
      resetAndClose()
    } catch (error) {
      toast.error(getErrorMessage(error, t('apply.error')))
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={t('apply.title', { title: offer?.title || '' })}
      description={t('apply.description')}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-800">
            <FileCheck2 className="h-4 w-4 text-brand-600" />
            {t('apply.savedCv')}
          </div>
          {profileQuery.data?.default_cv_filename ? (
            <p className="mt-1.5 truncate pl-6 text-xs text-slate-600">
              {profileQuery.data.default_cv_filename}
            </p>
          ) : null}
          {!hasSavedCv ? (
            <p className="mt-2 text-xs text-rose-600">
              <Link to="/profile/setup" onClick={handleClose} className="font-semibold underline">
                {t('apply.uploadCvInProfile')}
              </Link>
            </p>
          ) : null}
        </div>

        {video ? <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{t('apply.videoReady')}</p> : null}
        {!video ? (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {t('apply.videoMissing')}{' '}
            <Link to={`/offers/${offer.id}/record-video`} onClick={handleClose} className="font-semibold underline">
              {t('videoRecorder.start')}
            </Link>
          </p>
        ) : null}

        <div>
          <label htmlFor="apply-cover-letter" className="field-label">
            {t('apply.coverLetter')}{' '}
            <span className="font-normal text-slate-400">({t('common.optional')})</span>
          </label>
          <textarea
            id="apply-cover-letter"
            value={coverLetter}
            onChange={(event) => setCoverLetter(event.target.value)}
            rows={5}
            maxLength={5000}
            placeholder={t('apply.coverLetterPlaceholder')}
            className="field-textarea"
          />
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            {t('apply.cancel')}
          </button>
          <button
            type="submit"
            disabled={apply.isPending || !hasSavedCv}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {apply.isPending ? t('apply.sending') : t('apply.sendApplication')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

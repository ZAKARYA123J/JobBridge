import { useState } from 'react'
import { FileText, Send, UploadCloud } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Modal } from '../ui/Modal'
import { useApplyToOffer } from '../../hooks/useApplications'
import { useAuthStore } from '../../stores/authStore'
import { getErrorMessage } from '../../lib/api'

const MAX_CV_BYTES = 4 * 1024 * 1024
const ALLOWED_CV_EXTENSIONS = ['pdf', 'doc', 'docx']

function isValidCvFile(file) {
  if (!file) return false
  const ext = file.name.split('.').pop()?.toLowerCase()
  return ALLOWED_CV_EXTENSIONS.includes(ext) && file.size <= MAX_CV_BYTES
}

export function ApplyModal({ open, onClose, offer }) {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const hasSavedCv = Boolean(user?.has_default_cv)
  const [coverLetter, setCoverLetter] = useState('')
  const [cv, setCv] = useState(null)
  const [useProfileCv, setUseProfileCv] = useState(hasSavedCv)
  const apply = useApplyToOffer()

  function handleClose() {
    if (apply.isPending) return
    setCoverLetter('')
    setCv(null)
    setUseProfileCv(hasSavedCv)
    onClose()
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0] || null
    if (!file) {
      setCv(null)
      return
    }
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!ALLOWED_CV_EXTENSIONS.includes(ext)) {
      toast.error(t('apply.invalidFileType'))
      event.target.value = ''
      return
    }
    if (file.size > MAX_CV_BYTES) {
      toast.error(t('apply.fileTooLarge'))
      event.target.value = ''
      return
    }
    setCv(file)
    setUseProfileCv(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!useProfileCv && !isValidCvFile(cv)) {
      toast.error(t('apply.noCv'))
      return
    }

    try {
      await apply.mutateAsync({
        offerId: offer.id,
        coverLetter,
        cv: useProfileCv ? null : cv,
        useProfileCv,
      })
      toast.success(t('apply.success'))
      handleClose()
    } catch (error) {
      toast.error(getErrorMessage(error, t('apply.error')))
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
        {hasSavedCv ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={useProfileCv}
                onChange={(event) => {
                  setUseProfileCv(event.target.checked)
                  if (event.target.checked) setCv(null)
                }}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              {t('apply.useSavedCv')}
            </label>
          </div>
        ) : null}

        {!useProfileCv ? (
          <div>
            <label htmlFor="apply-cv" className="field-label">
              {t('apply.cv')} <span className="text-rose-500">*</span>
            </label>
            <label
              htmlFor="apply-cv"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/50"
            >
              {cv ? (
                <>
                  <FileText className="h-7 w-7 text-brand-600" />
                  <span className="text-sm font-medium text-slate-800">{cv.name}</span>
                  <span className="text-xs text-slate-500">{t('apply.chooseDifferent')}</span>
                </>
              ) : (
                <>
                  <UploadCloud className="h-7 w-7 text-slate-400" />
                  <span className="text-sm font-medium text-slate-700">{t('apply.upload')}</span>
                  <span className="text-xs text-slate-500">{t('apply.fileHint')}</span>
                </>
              )}
              <input
                id="apply-cv"
                type="file"
                accept=".pdf,.doc,.docx,application/pdf"
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>
          </div>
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
            rows={6}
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
            disabled={apply.isPending}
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

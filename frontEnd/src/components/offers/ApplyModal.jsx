import { useState } from 'react'
import { FileText, Send, UploadCloud } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Modal } from '../ui/Modal'
import { useApplyToOffer } from '../../hooks/useApplications'
import { getErrorMessage } from '../../lib/api'

export function ApplyModal({ open, onClose, offer }) {
  const { t } = useTranslation()
  const [coverLetter, setCoverLetter] = useState('')
  const [cv, setCv] = useState(null)
  const apply = useApplyToOffer()

  function handleClose() {
    if (apply.isPending) return
    setCoverLetter('')
    setCv(null)
    onClose()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!cv) {
      toast.error(t('apply.noCv'))
      return
    }

    try {
      await apply.mutateAsync({ offerId: offer.id, coverLetter, cv })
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
              onChange={(event) => setCv(event.target.files?.[0] || null)}
            />
          </label>
        </div>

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

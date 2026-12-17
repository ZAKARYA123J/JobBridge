import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, FileCheck2, FileText, Send, UploadCloud, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Modal } from '../ui/Modal'
import { useApplyToOffer } from '../../hooks/useApplications'
import { useProfile } from '../../hooks/useProfile'
import { getErrorMessage } from '../../lib/api'
import { hasAllowedCvExtension, MAX_CV_BYTES } from '../../lib/files'
import { cn } from '../../lib/format'

export function ApplyModal({ open, onClose, offer, initialVideo = null }) {
  const { t } = useTranslation()
  const profileQuery = useProfile()
  const profile = profileQuery.data
  const cvs = profile?.cvs || []
  const hasSavedCv = Boolean(profile?.has_default_cv)
  const [step, setStep] = useState('details')
  const [cvChoice, setCvChoice] = useState('default')
  const [newCvFile, setNewCvFile] = useState(null)
  const [cvName, setCvName] = useState('')
  const [coverLetter, setCoverLetter] = useState('')
  const [answers, setAnswers] = useState([])
  const [video, setVideo] = useState(initialVideo)
  const [uploadPercent, setUploadPercent] = useState(null)
  const submittingRef = useRef(false)
  const apply = useApplyToOffer()

  const questions = offer?.screening_questions || []

  useEffect(() => {
    if (!open) return
    setStep('details')
    setVideo(initialVideo)
    setAnswers(Array.from({ length: questions.length }, () => ''))
    const defaultCv = cvs.find((cv) => cv.is_default)
    setCvChoice(defaultCv ? String(defaultCv.id) : 'default')
    setNewCvFile(null)
    setCvName('')
    setUploadPercent(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialVideo, questions.length])

  function resetAndClose() {
    setCoverLetter('')
    setVideo(null)
    setStep('details')
    setNewCvFile(null)
    setCvName('')
    setUploadPercent(null)
    onClose()
  }

  function handleClose() {
    if (submittingRef.current) return
    resetAndClose()
  }

  function handleCvFile(event) {
    const file = event.target.files?.[0] || null
    event.target.value = ''
    if (!file) return
    if (!hasAllowedCvExtension(file)) {
      toast.error(t('setup.invalidFileType'))
      return
    }
    if (file.size > MAX_CV_BYTES) {
      toast.error(t('setup.fileTooLarge'))
      return
    }
    setNewCvFile(file)
    setCvChoice('new')
    if (!cvName) setCvName(file.name)
  }

  function validateDetails() {
    if (cvChoice === 'new' && !newCvFile) {
      toast.error(t('apply.cvRequired'))
      return false
    }
    if (cvChoice === 'default' && !hasSavedCv && !cvs.length) {
      toast.error(t('apply.cvRequired'))
      return false
    }
    for (let index = 0; index < questions.length; index += 1) {
      if (!answers[index]?.trim()) {
        toast.error(t('apply.questionsRequired'))
        return false
      }
    }
    return true
  }

  function goToReview(event) {
    event.preventDefault()
    if (!validateDetails()) return
    setStep('review')
  }

  async function handleSubmit() {
    if (submittingRef.current) return
    submittingRef.current = true
    try {
      await apply.mutateAsync({
        offerId: offer.id,
        coverLetter,
        video,
        cvId: cvChoice !== 'new' && cvChoice !== 'default' ? Number(cvChoice) : undefined,
        cvFile: cvChoice === 'new' ? newCvFile : undefined,
        answers,
        onUploadProgress: (event) => {
          if (event.total) setUploadPercent(Math.round((event.loaded / event.total) * 100))
        },
      })
      toast.success(t('apply.success'))
      resetAndClose()
    } catch (error) {
      toast.error(getErrorMessage(error, t('apply.error')))
    } finally {
      submittingRef.current = false
      setUploadPercent(null)
    }
  }

  const selectedCv = cvs.find((cv) => String(cv.id) === cvChoice)
  const reviewCvLabel =
    cvChoice === 'new'
      ? newCvFile?.name
      : selectedCv?.name || profile?.default_cv_filename || t('apply.noCvSelected')

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={t('apply.title', { title: offer?.title || '' })}
      description={step === 'details' ? t('apply.description') : t('apply.reviewDesc')}
    >
      {step === 'details' ? (
        <form onSubmit={goToReview} className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-2.5 text-sm font-medium text-slate-800">
              <FileCheck2 className="h-4 w-4 text-brand-600" />
              {t('apply.chooseCv')}
            </div>
            <div className="mt-3 space-y-2">
              {cvs.map((cv) => (
                <label
                  key={cv.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs transition',
                    cvChoice === String(cv.id) ? 'border-brand-400 ring-2 ring-brand-100' : 'border-slate-200',
                  )}
                >
                  <input
                    type="radio"
                    name="apply-cv"
                    value={String(cv.id)}
                    checked={cvChoice === String(cv.id)}
                    onChange={() => setCvChoice(String(cv.id))}
                    className="accent-brand-600"
                  />
                  <FileText className="h-3.5 w-3.5 text-slate-400" />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-700">{cv.name}</span>
                  {cv.is_default ? (
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                      {t('apply.defaultCv')}
                    </span>
                  ) : null}
                </label>
              ))}
              {!cvs.length && hasSavedCv ? (
                <label
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs',
                    cvChoice === 'default' ? 'border-brand-400 ring-2 ring-brand-100' : 'border-slate-200',
                  )}
                >
                  <input
                    type="radio"
                    name="apply-cv"
                    value="default"
                    checked={cvChoice === 'default'}
                    onChange={() => setCvChoice('default')}
                    className="accent-brand-600"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
                    {profile?.default_cv_filename || t('apply.defaultCv')}
                  </span>
                </label>
              ) : null}
              <label
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg border border-dashed bg-white px-3 py-2 text-xs transition hover:border-brand-300',
                  cvChoice === 'new' ? 'border-brand-400 ring-2 ring-brand-100' : 'border-slate-300',
                )}
              >
                <input
                  type="radio"
                  name="apply-cv"
                  value="new"
                  checked={cvChoice === 'new'}
                  onChange={() => setCvChoice('new')}
                  className="accent-brand-600"
                />
                <UploadCloud className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-medium text-slate-700">
                  {newCvFile ? newCvFile.name : t('apply.uploadNewCv')}
                </span>
                <input type="file" accept=".pdf,.doc,.docx,application/pdf" className="sr-only" onChange={handleCvFile} />
              </label>
              {cvChoice === 'new' ? (
                <div>
                  <label htmlFor="apply-cv-name" className="field-label mt-2">
                    {t('apply.cvName')}
                  </label>
                  <input
                    id="apply-cv-name"
                    type="text"
                    value={cvName}
                    onChange={(event) => setCvName(event.target.value)}
                    placeholder={t('apply.cvNamePlaceholder')}
                    maxLength={255}
                    className="field-input"
                  />
                </div>
              ) : null}
            </div>
            {!hasSavedCv && !cvs.length ? (
              <p className="mt-2 text-xs text-rose-600">
                <Link to="/profile/setup" onClick={handleClose} className="font-semibold underline">
                  {t('apply.uploadCvInProfile')}
                </Link>
              </p>
            ) : null}
          </div>

          {video ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              <span>{t('apply.videoReady')}</span>
              <button
                type="button"
                onClick={() => setVideo(null)}
                className="inline-flex items-center gap-1 text-xs font-semibold underline"
              >
                <X className="h-3 w-3" />
                {t('apply.removeVideo')}
              </button>
            </div>
          ) : (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <span className="font-semibold">{t('apply.videoOptional')}.</span> {t('apply.videoOptionalHint')}{' '}
              <Link to={`/offers/${offer.id}/record-video`} onClick={handleClose} className="font-semibold underline">
                {t('videoRecorder.start')}
              </Link>
            </p>
          )}

          {questions.length ? (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">{t('apply.questions')}</h3>
              {questions.map((question, index) => (
                <div key={index}>
                  <label htmlFor={`apply-question-${index}`} className="field-label">
                    {question} <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id={`apply-question-${index}`}
                    rows={3}
                    maxLength={2000}
                    value={answers[index] || ''}
                    onChange={(event) => {
                      const next = [...answers]
                      next[index] = event.target.value
                      setAnswers(next)
                    }}
                    placeholder={t('apply.answerPlaceholder')}
                    className="field-textarea"
                  />
                </div>
              ))}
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
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
            >
              {t('apply.preview')}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          <h3 className="text-base font-semibold text-slate-900">{t('apply.reviewTitle')}</h3>
          <dl className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t('apply.reviewCv')}</dt>
              <dd className="mt-1 font-medium text-slate-800">{reviewCvLabel}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t('apply.reviewVideo')}</dt>
              <dd className="mt-1 flex items-center gap-1.5 text-slate-700">
                {video ? <Check className="h-4 w-4 text-emerald-600" /> : null}
                {video ? t('apply.videoReady') : t('apply.videoOptional')}
              </dd>
            </div>
            {coverLetter ? (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t('apply.reviewCover')}</dt>
                <dd className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">{coverLetter}</dd>
              </div>
            ) : null}
            {questions.map((question, index) => (
              <div key={index}>
                <dt className="text-xs font-semibold text-slate-500">{question}</dt>
                <dd className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">{answers[index]}</dd>
              </div>
            ))}
          </dl>

          {uploadPercent !== null ? (
            <div>
              <p className="text-xs font-medium text-slate-600">
                {t('apply.uploadProgress', { percent: uploadPercent })}
              </p>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${uploadPercent}%` }} />
              </div>
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={() => setStep('details')}
              disabled={apply.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('apply.back')}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={apply.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {apply.isPending ? t('apply.sending') : t('apply.sendApplication')}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

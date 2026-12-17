import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FileText,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import {
  downloadProfileCv,
  useCompleteProfile,
  useDeleteProfileCv,
  useProfile,
  useUploadProfileCv,
} from '../hooks/useProfile'
import { getErrorMessage } from '../lib/api'
import { hasAllowedCvExtension, isCvFile, MAX_CV_BYTES } from '../lib/files'
import { cn } from '../lib/format'

function toForm(profile) {
  return {
    name: profile?.name || '',
    phone: profile?.phone || '',
    headline: profile?.headline || '',
    location: profile?.location || '',
    website: profile?.website || '',
    bio: profile?.bio || '',
  }
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function CandidateSetupPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const profileQuery = useProfile()
  const completeProfile = useCompleteProfile()
  const uploadCv = useUploadProfileCv()
  const deleteCv = useDeleteProfileCv()

  const profile = profileQuery.data
  const [step, setStep] = useState(1)
  const [form, setForm] = useState(() => toForm(profile))
  const [cv, setCv] = useState(null)
  const hydrated = useRef(Boolean(profile))

  useEffect(() => {
    if (profile && !hydrated.current) {
      hydrated.current = true
      setForm(toForm(profile))
    }
  }, [profile])

  const hasSavedCv = Boolean(profile?.has_default_cv)
  const busy = uploadCv.isPending || deleteCv.isPending || completeProfile.isPending

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function handleFileChange(event) {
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
    setCv(file)
  }

  async function handleUpload() {
    if (!cv) {
      toast.error(t('setup.noCv'))
      return
    }

    try {
      await uploadCv.mutateAsync({ cv })
      setCv(null)
      toast.success(t('setup.cvUploaded'))
      setStep(3)
    } catch (error) {
      toast.error(getErrorMessage(error, t('setup.cvError')))
    }
  }

  async function handleRemoveCv() {
    try {
      await deleteCv.mutateAsync()
      setCv(null)
      toast.success(t('setup.cvRemoved'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('setup.cvError')))
    }
  }

  async function handleDownloadCv() {
    try {
      await downloadProfileCv()
    } catch {
      toast.error(t('setup.downloadError'))
    }
  }

  async function handleFinish() {
    if (!form.name.trim()) {
      setStep(1)
      toast.error(t('profile.nameRequired'))
      return
    }
    if (!hasSavedCv) {
      setStep(2)
      toast.error(t('setup.noCv'))
      return
    }

    try {
      await completeProfile.mutateAsync({
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        headline: form.headline.trim() || null,
        location: form.location.trim() || null,
        website: form.website.trim() || null,
        bio: form.bio.trim() || null,
      })
      toast.success(t('setup.finished'))
      navigate('/dashboard', { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error, t('setup.finishError')))
    }
  }

  if (profileQuery.isLoading && !profile) {
    return (
      <div className="container-page py-16">
        <div className="card flex items-center justify-center gap-2 px-6 py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          {t('profile.loading')}
        </div>
      </div>
    )
  }

  return (
    <div className="container-page max-w-3xl py-10">
      <header className="text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{t('setup.eyebrow')}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {t('setup.title')}
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">{t('setup.subtitle')}</p>
      </header>

      <ol className="mt-8 flex items-center justify-center gap-2 sm:gap-4">
        {[1, 2, 3].map((number) => (
          <li key={number} className="flex items-center gap-2 sm:gap-4">
            <span
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold',
                step === number
                  ? 'bg-brand-600 text-white ring-4 ring-brand-100'
                  : step > number
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-100 text-slate-500',
              )}
            >
              {step > number ? <Check className="h-4 w-4" /> : number}
            </span>
            <span className={cn('hidden text-xs font-medium sm:block', step === number ? 'text-slate-900' : 'text-slate-500')}>
              {t(`setup.step${number}`)}
            </span>
            {number < 3 ? <span className="h-px w-6 bg-slate-200 sm:w-10" /> : null}
          </li>
        ))}
      </ol>

      <section className="card mt-6 p-6 sm:p-8">
        {step === 1 ? (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!form.name.trim()) {
                toast.error(t('profile.nameRequired'))
                return
              }
              setStep(2)
            }}
            className="space-y-5"
          >
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{t('setup.detailsTitle')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('setup.detailsDesc')}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="setup-name" className="field-label">
                  {t('profile.fullName')} <span className="text-rose-600">*</span>
                </label>
                <input
                  id="setup-name"
                  required
                  value={form.name}
                  onChange={(event) => update('name', event.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="setup-phone" className="field-label">{t('profile.phone')}</label>
                <input
                  id="setup-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(event) => update('phone', event.target.value)}
                  placeholder={t('profile.phonePlaceholder')}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="setup-location" className="field-label">{t('profile.location')}</label>
                <input
                  id="setup-location"
                  value={form.location}
                  onChange={(event) => update('location', event.target.value)}
                  placeholder={t('profile.locationPlaceholder')}
                  className="field-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="setup-headline" className="field-label">{t('profile.headline')}</label>
                <input
                  id="setup-headline"
                  maxLength={255}
                  value={form.headline}
                  onChange={(event) => update('headline', event.target.value)}
                  placeholder={t('profile.headlineExample')}
                  className="field-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="setup-website" className="field-label">{t('profile.website')}</label>
                <input
                  id="setup-website"
                  type="url"
                  value={form.website}
                  onChange={(event) => update('website', event.target.value)}
                  placeholder={t('profile.websitePlaceholder')}
                  className="field-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="setup-bio" className="field-label">{t('profile.about')}</label>
                <textarea
                  id="setup-bio"
                  rows={4}
                  maxLength={2000}
                  value={form.bio}
                  onChange={(event) => update('bio', event.target.value)}
                  placeholder={t('profile.aboutPlaceholder')}
                  className="field-textarea"
                />
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-5">
              <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700">
                {t('common.next')}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{t('setup.cvTitle')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('setup.cvDesc')}</p>
            </div>

            <label
              htmlFor="setup-cv"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center transition hover:border-brand-300 hover:bg-brand-50/50"
            >
              {cv ? (
                <>
                  <FileText className="h-7 w-7 text-brand-600" />
                  <span className="text-sm font-medium text-slate-800">{cv.name}</span>
                  <span className="text-xs text-slate-500">{formatSize(cv.size)}</span>
                </>
              ) : (
                <>
                  <UploadCloud className="h-7 w-7 text-slate-400" />
                  <span className="text-sm font-medium text-slate-700">{t('setup.uploadCv')}</span>
                  <span className="text-xs text-slate-500">{t('apply.fileHint')}</span>
                </>
              )}
              <input
                id="setup-cv"
                type="file"
                accept=".pdf,.doc,.docx,application/pdf"
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>

            {hasSavedCv ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                  <Check className="h-4 w-4" />
                  {t('setup.cvSaved')}
                  {profile.default_cv_filename ? ` — ${profile.default_cv_filename}` : ''}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadCv}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t('setup.downloadCv')}
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveCv}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('setup.removeCv')}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
                {t('common.previous')}
              </button>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                {hasSavedCv && !cv ? (
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    {t('common.next')}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={busy || !isCvFile(cv)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {uploadCv.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                  {t('setup.uploadAndContinue')}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{t('setup.reviewTitle')}</h2>
              <p className="mt-1 text-sm text-slate-500">{t('setup.reviewDesc')}</p>
            </div>

            <dl className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">{t('profile.fullName')}</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{form.name || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t('profile.headline')}</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{form.headline || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t('profile.location')}</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{form.location || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t('setup.cv')}</dt>
                <dd className="mt-0.5 truncate font-medium text-slate-800">
                  {profile?.default_cv_filename || t('setup.cvSaved')}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
                {t('common.previous')}
              </button>
              <button
                type="button"
                onClick={handleFinish}
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {completeProfile.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {t('setup.finish')}
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}

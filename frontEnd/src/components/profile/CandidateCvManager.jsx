import { useState } from 'react'
import { Check, Download, FileText, Loader2, Star, Trash2, UploadCloud } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import {
  downloadProfileCv,
  useDeleteCandidateCv,
  useSetDefaultCv,
  useUploadProfileCv,
} from '../../hooks/useProfile'
import { getErrorMessage } from '../../lib/api'
import { hasAllowedCvExtension, MAX_CV_BYTES } from '../../lib/files'

export function CandidateCvManager({ profile }) {
  const { t } = useTranslation()
  const cvs = profile.cvs || []
  const uploadCv = useUploadProfileCv()
  const setDefaultCv = useSetDefaultCv()
  const deleteCv = useDeleteCandidateCv()
  const [file, setFile] = useState(null)
  const [name, setName] = useState('')

  function handleFileChange(event) {
    const next = event.target.files?.[0] || null
    event.target.value = ''
    if (!next) return
    if (!hasAllowedCvExtension(next)) {
      toast.error(t('setup.invalidFileType'))
      return
    }
    if (next.size > MAX_CV_BYTES) {
      toast.error(t('setup.fileTooLarge'))
      return
    }
    setFile(next)
    if (!name) setName(next.name)
  }

  async function handleUpload(event) {
    event.preventDefault()
    if (!file) return
    try {
      await uploadCv.mutateAsync({ cv: file, name: name.trim() || undefined })
      setFile(null)
      setName('')
      toast.success(t('profile.cvUploaded'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('setup.cvError')))
    }
  }

  async function handleDefault(id) {
    try {
      await setDefaultCv.mutateAsync(id)
      toast.success(t('profile.cvDefaultUpdated'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('setup.cvError')))
    }
  }

  async function handleDelete(id) {
    try {
      await deleteCv.mutateAsync(id)
      toast.success(t('profile.cvDeleted'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('setup.cvError')))
    }
  }

  async function handleDownload() {
    try {
      await downloadProfileCv()
    } catch {
      toast.error(t('setup.downloadError'))
    }
  }

  return (
    <section className="card p-6">
      <div className="border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <FileText className="h-[18px] w-[18px] text-slate-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">{t('profile.cvManagement')}</h2>
        </div>
        <p className="mt-1 text-sm leading-6 text-slate-500">{t('profile.cvManagementDesc')}</p>
      </div>

      <ul className="mt-4 space-y-2">
        {cvs.map((cv) => (
          <li key={cv.id} className="rounded-xl border border-slate-200 px-3 py-2.5">
            <div className="flex items-start gap-2">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800">{cv.name}</p>
                {cv.filename ? <p className="truncate text-xs text-slate-500">{cv.filename}</p> : null}
              </div>
              {cv.is_default ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  <Check className="h-3 w-3" />
                  {t('profile.defaultCv')}
                </span>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {!cv.is_default ? (
                <button
                  type="button"
                  onClick={() => handleDefault(cv.id)}
                  disabled={setDefaultCv.isPending}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Star className="h-3 w-3" />
                  {t('profile.makeDefault')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                >
                  <Download className="h-3 w-3" />
                  {t('setup.downloadCv')}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDelete(cv.id)}
                disabled={deleteCv.isPending}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                {t('profile.deleteCv')}
              </button>
            </div>
          </li>
        ))}
        {!cvs.length && profile.has_default_cv ? (
          <li className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
            <p className="truncate text-sm font-medium text-emerald-800">
              {profile.default_cv_filename || t('setup.cvSaved')}
            </p>
            <button
              type="button"
              onClick={handleDownload}
              className="mt-2 inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-700"
            >
              <Download className="h-3 w-3" />
              {t('setup.downloadCv')}
            </button>
          </li>
        ) : null}
      </ul>

      <form onSubmit={handleUpload} className="mt-4 space-y-2 border-t border-slate-100 pt-4">
        <label
          htmlFor="profile-cv-multi"
          className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50/50"
        >
          <UploadCloud className="h-4 w-4" />
          {file ? file.name : t('profile.uploadNewCv')}
          <input
            id="profile-cv-multi"
            type="file"
            accept=".pdf,.doc,.docx,application/pdf"
            className="sr-only"
            onChange={handleFileChange}
          />
        </label>
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t('profile.cvNamePlaceholder')}
          aria-label={t('profile.cvName')}
          className="field-input"
        />
        <button
          type="submit"
          disabled={uploadCv.isPending || !file}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploadCv.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
          {t('profile.uploadNewCv')}
        </button>
      </form>
    </section>
  )
}

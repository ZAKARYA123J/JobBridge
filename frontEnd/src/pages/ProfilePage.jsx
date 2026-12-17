import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, Download, FileText, ImagePlus, Loader2, Lock, Mail, MapPin, Save, Trash2, UploadCloud, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Modal } from '../components/ui/Modal'
import {
  downloadProfileCv,
  useDeleteAccount,
  useDeleteAvatar,
  useDeleteProfileCv,
  useProfile,
  useUpdatePassword,
  useUpdateProfile,
  useUploadAvatar,
  useUploadProfileCv,
} from '../hooks/useProfile'
import { getErrorMessage } from '../lib/api'
import {
  hasAllowedAvatarExtension,
  hasAllowedCvExtension,
  isCvFile,
  MAX_AVATAR_BYTES,
  MAX_CV_BYTES,
} from '../lib/files'
import { formatDate, initials } from '../lib/format'
import { roleLabel } from '../lib/enums'

const EMPTY_PASSWORD_FORM = { current_password: '', password: '', password_confirmation: '' }
const MIN_PASSWORD_LENGTH = 8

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

function SectionHeader({ icon: Icon, title, description }) {
  return (
    <div className="border-b border-slate-100 pb-4">
      <div className="flex items-center gap-2.5">
        <Icon className="h-[18px] w-[18px] text-slate-400" aria-hidden="true" />
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      </div>
      {description ? <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p> : null}
    </div>
  )
}

function Spinner({ pending, icon: Icon }) {
  return pending ? (
    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
  ) : (
    <Icon className="h-4 w-4" aria-hidden="true" />
  )
}

export function ProfilePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const profileQuery = useProfile()
  const updateProfile = useUpdateProfile()
  const updatePassword = useUpdatePassword()
  const deleteAccount = useDeleteAccount()
  const uploadCv = useUploadProfileCv()
  const deleteCv = useDeleteProfileCv()
  const uploadAvatar = useUploadAvatar()
  const deleteAvatar = useDeleteAvatar()

  const profile = profileQuery.data

  const [form, setForm] = useState(() => toForm(profile))
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState('')
  const avatarPreviewRef = useRef('')
  const [cvFile, setCvFile] = useState(null)
  const [passwordForm, setPasswordForm] = useState(EMPTY_PASSWORD_FORM)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')

  // The profile often arrives after first render; fill the form once it does.
  const hydrated = useRef(Boolean(profile))
  useEffect(() => {
    if (profile && !hydrated.current) {
      hydrated.current = true
      setForm(toForm(profile))
    }
  }, [profile])

  useEffect(() => () => {
    if (avatarPreviewRef.current) window.URL.revokeObjectURL(avatarPreviewRef.current)
  }, [])

  const isDirty = useMemo(() => {
    if (!profile) return false
    const saved = toForm(profile)
    return Object.keys(saved).some((key) => saved[key] !== form[key])
  }, [profile, form])

  const passwordTooShort =
    passwordForm.password.length > 0 && passwordForm.password.length < MIN_PASSWORD_LENGTH
  const passwordsMismatch =
    passwordForm.password_confirmation.length > 0 &&
    passwordForm.password !== passwordForm.password_confirmation

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function updatePasswordField(field, value) {
    setPasswordForm((current) => ({ ...current, [field]: value }))
  }

  function closeDeleteModal() {
    setDeleteOpen(false)
    setDeletePassword('')
  }

  async function handleProfileSubmit(event) {
    event.preventDefault()

    if (!form.name.trim()) {
      toast.error(t('profile.nameRequired'))
      return
    }

    try {
      await updateProfile.mutateAsync({
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        headline: form.headline.trim() || null,
        location: form.location.trim() || null,
        website: form.website.trim() || null,
        bio: form.bio.trim() || null,
      })
      toast.success(t('profile.updated'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('profile.updateError')))
    }
  }

  function clearAvatarSelection() {
    if (avatarPreviewRef.current) window.URL.revokeObjectURL(avatarPreviewRef.current)
    avatarPreviewRef.current = ''
    setAvatarPreview('')
    setAvatarFile(null)
  }

  function handleAvatarChange(event) {
    const file = event.target.files?.[0] || null
    event.target.value = ''
    if (!file) return

    if (!hasAllowedAvatarExtension(file) || (file.type && !file.type.startsWith('image/'))) {
      toast.error(t('profile.invalidPhotoType'))
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error(t('profile.photoTooLarge'))
      return
    }

    clearAvatarSelection()
    avatarPreviewRef.current = window.URL.createObjectURL(file)
    setAvatarPreview(avatarPreviewRef.current)
    setAvatarFile(file)
  }

  async function handleAvatarUpload() {
    if (!avatarFile) return

    try {
      await uploadAvatar.mutateAsync(avatarFile)
      clearAvatarSelection()
      toast.success(t('profile.photoUploaded'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('profile.photoError')))
    }
  }

  async function handleAvatarRemove() {
    try {
      await deleteAvatar.mutateAsync()
      clearAvatarSelection()
      toast.success(t('profile.photoRemoved'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('profile.photoError')))
    }
  }

  function handleCvChange(event) {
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
    setCvFile(file)
  }

  async function handleCvUpload() {
    if (!cvFile) return

    try {
      await uploadCv.mutateAsync(cvFile)
      setCvFile(null)
      toast.success(t('setup.cvUploaded'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('setup.cvError')))
    }
  }

  async function handleCvRemove() {
    try {
      await deleteCv.mutateAsync()
      setCvFile(null)
      toast.success(t('setup.cvRemoved'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('setup.cvError')))
    }
  }

  async function handleCvDownload() {
    try {
      await downloadProfileCv()
    } catch {
      toast.error(t('setup.downloadError'))
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault()

    if (passwordForm.password !== passwordForm.password_confirmation) {
      toast.error(t('profile.newPasswordsMismatch'))
      return
    }

    try {
      await updatePassword.mutateAsync(passwordForm)
      setPasswordForm(EMPTY_PASSWORD_FORM)
      toast.success(t('profile.passwordChanged'))
    } catch (error) {
      toast.error(getErrorMessage(error, t('profile.passwordError')))
    }
  }

  async function handleDeleteAccount(event) {
    event.preventDefault()

    try {
      await deleteAccount.mutateAsync({ current_password: deletePassword })
      toast.success(t('profile.accountDeleted'))
      navigate('/')
    } catch (error) {
      toast.error(getErrorMessage(error, t('profile.deleteError')))
    }
  }

  if (!profile) {
    return (
      <div className="container-page py-16">
        <div
          role="status"
          className="card flex items-center justify-center gap-2 px-6 py-16 text-sm text-slate-500"
        >
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          {t('profile.loading')}
        </div>
      </div>
    )
  }

  return (
    <div className="container-page max-w-5xl py-10">
      {/* Identity header */}
      <header className="card p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {profile.avatar_url || avatarPreview ? (
            <img
              src={avatarPreview || profile.avatar_url}
              alt={profile.name}
              className="h-20 w-20 shrink-0 rounded-full object-cover ring-1 ring-brand-100"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-brand-50 text-2xl font-semibold text-brand-700 ring-1 ring-brand-100"
            >
              {initials(profile.name)}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-900">
                {profile.name}
              </h1>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {roleLabel(t, profile)}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {profile.headline || t('profile.headlinePlaceholder')}
            </p>

            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-slate-500">
              <div className="flex items-center gap-1.5">
                <dt className="sr-only">{t('profile.email')}</dt>
                <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <dd className="truncate">{profile.email}</dd>
              </div>
              {profile.location ? (
                <div className="flex items-center gap-1.5">
                  <dt className="sr-only">{t('profile.location')}</dt>
                  <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <dd>{profile.location}</dd>
                </div>
              ) : null}
              {profile.created_at ? (
                <div>
                  <dd>{t('profile.memberSince', { date: formatDate(profile.created_at) })}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <label
            htmlFor="profile-avatar"
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            {t('profile.changePhoto')}
            <input
              id="profile-avatar"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={handleAvatarChange}
            />
          </label>
          {avatarFile ? (
            <button
              type="button"
              onClick={handleAvatarUpload}
              disabled={uploadAvatar.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
            >
              <Spinner pending={uploadAvatar.isPending} icon={Save} />
              {t('profile.uploadPhoto')}
            </button>
          ) : null}
          {profile.avatar_url ? (
            <button
              type="button"
              onClick={handleAvatarRemove}
              disabled={deleteAvatar.isPending}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <Spinner pending={deleteAvatar.isPending} icon={Trash2} />
              {t('profile.removePhoto')}
            </button>
          ) : null}
          <span className="text-xs text-slate-500">{t('profile.photoHint')}</span>
        </div>
      </header>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        {/* Personal information */}
        <form onSubmit={handleProfileSubmit} className="card p-6 sm:p-8">
          <SectionHeader
            icon={UserRound}
            title={t('profile.personalInfo')}
            description={t('profile.personalInfoDesc')}
          />

          <div className="mt-6 grid gap-x-5 gap-y-5 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-name" className="field-label">
                {t('profile.fullName')} <span className="text-rose-600">*</span>
              </label>
              <input
                id="profile-name"
                type="text"
                required
                autoComplete="name"
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="profile-email" className="field-label">
                {t('profile.email')}
              </label>
              <input
                id="profile-email"
                type="email"
                value={profile.email}
                disabled
                aria-describedby="profile-email-hint"
                className="field-input disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
              />
              <p id="profile-email-hint" className="mt-1.5 text-xs text-slate-500">
                {t('profile.emailReadOnly')}
              </p>
            </div>
            <div>
              <label htmlFor="profile-phone" className="field-label">
                {t('profile.phone')}
              </label>
              <input
                id="profile-phone"
                type="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(event) => update('phone', event.target.value)}
                placeholder={t('profile.phonePlaceholder')}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="profile-location" className="field-label">
                {t('profile.location')}
              </label>
              <input
                id="profile-location"
                type="text"
                autoComplete="address-level2"
                value={form.location}
                onChange={(event) => update('location', event.target.value)}
                placeholder={t('profile.locationPlaceholder')}
                className="field-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="profile-headline" className="field-label">
                {t('profile.headline')}
              </label>
              <input
                id="profile-headline"
                type="text"
                maxLength={255}
                value={form.headline}
                onChange={(event) => update('headline', event.target.value)}
                placeholder={t('profile.headlineExample')}
                className="field-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="profile-website" className="field-label">
                {t('profile.website')}
              </label>
              <input
                id="profile-website"
                type="url"
                autoComplete="url"
                value={form.website}
                onChange={(event) => update('website', event.target.value)}
                placeholder={t('profile.websitePlaceholder')}
                className="field-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="profile-bio" className="field-label">
                {t('profile.about')}
              </label>
              <textarea
                id="profile-bio"
                rows={5}
                maxLength={2000}
                value={form.bio}
                onChange={(event) => update('bio', event.target.value)}
                placeholder={t('profile.aboutPlaceholder')}
                className="field-textarea"
              />
              <p className="mt-1.5 text-right text-xs tabular-nums text-slate-500">
                {form.bio.length}/2000
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
            {isDirty ? (
              <button
                type="button"
                onClick={() => setForm(toForm(profile))}
                disabled={updateProfile.isPending}
                className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-60"
              >
                {t('common.cancel')}
              </button>
            ) : null}
            <button
              type="submit"
              disabled={updateProfile.isPending || !isDirty}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Spinner pending={updateProfile.isPending} icon={Save} />
              {updateProfile.isPending ? t('profile.saving') : t('profile.saveChanges')}
            </button>
          </div>
        </form>

        {/* Side column */}
        <div className="space-y-6">
          {profile.role === 'CANDIDATE' ? (
            <section className="card p-6">
              <SectionHeader
                icon={FileText}
                title={t('profile.cvTitle')}
                description={t('profile.cvDesc')}
              />

              {profile.has_default_cv ? (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                  <p className="flex items-center gap-2 text-sm font-medium text-emerald-800">
                    <FileText className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {profile.default_cv_filename || t('setup.cvSaved')}
                    </span>
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCvDownload}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {t('setup.downloadCv')}
                    </button>
                    <button
                      type="button"
                      onClick={handleCvRemove}
                      disabled={deleteCv.isPending}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('setup.removeCv')}
                    </button>
                  </div>
                </div>
              ) : null}

              <label
                htmlFor="profile-cv"
                className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition hover:border-brand-300 hover:bg-brand-50/50"
              >
                {cvFile ? <FileText className="h-6 w-6 text-brand-600" /> : <UploadCloud className="h-6 w-6 text-slate-400" />}
                <span className="text-sm font-medium text-slate-700">
                  {cvFile ? cvFile.name : t('setup.uploadCv')}
                </span>
                <span className="text-xs text-slate-500">{t('apply.fileHint')}</span>
                <input
                  id="profile-cv"
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf"
                  className="sr-only"
                  onChange={handleCvChange}
                />
              </label>

              <button
                type="button"
                onClick={handleCvUpload}
                disabled={uploadCv.isPending || !isCvFile(cvFile)}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploadCv.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                {profile.has_default_cv ? t('setup.replaceCv') : t('setup.uploadCv')}
              </button>
            </section>
          ) : null}

          {profile.organizations?.length ? (
            <section className="card p-6">
              <SectionHeader icon={Building2} title={t('profile.organizations')} />
              <ul className="mt-2 divide-y divide-slate-100">
                {profile.organizations.map((organization) => (
                  <li key={organization.id} className="flex items-center gap-3 py-3">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-600"
                    >
                      {initials(organization.name)}
                    </span>
                    <span className="truncate text-sm font-medium text-slate-800">
                      {organization.name}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <form onSubmit={handlePasswordSubmit} className="card p-6">
            <SectionHeader
              icon={Lock}
              title={t('profile.password')}
              description={t('profile.passwordHint')}
            />

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="current-password" className="field-label">
                  {t('profile.currentPassword')}
                </label>
                <input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={passwordForm.current_password}
                  onChange={(event) => updatePasswordField('current_password', event.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="new-password" className="field-label">
                  {t('profile.newPassword')}
                </label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  aria-invalid={passwordTooShort}
                  value={passwordForm.password}
                  onChange={(event) => updatePasswordField('password', event.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="confirm-password" className="field-label">
                  {t('profile.confirmNewPassword')}
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  aria-invalid={passwordsMismatch}
                  aria-describedby={passwordsMismatch ? 'confirm-password-error' : undefined}
                  value={passwordForm.password_confirmation}
                  onChange={(event) =>
                    updatePasswordField('password_confirmation', event.target.value)
                  }
                  className="field-input"
                />
                {passwordsMismatch ? (
                  <p id="confirm-password-error" role="alert" className="mt-1.5 text-xs text-rose-600">
                    {t('profile.newPasswordsMismatch')}
                  </p>
                ) : null}
              </div>
            </div>

            <button
              type="submit"
              disabled={
                updatePassword.isPending ||
                passwordTooShort ||
                passwordsMismatch ||
                !passwordForm.current_password ||
                !passwordForm.password
              }
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Spinner pending={updatePassword.isPending} icon={Lock} />
              {updatePassword.isPending ? t('profile.updating') : t('profile.updatePassword')}
            </button>
          </form>

          <section className="card border-rose-200 p-6">
            <SectionHeader
              icon={Trash2}
              title={t('profile.deleteAccount')}
              description={t('profile.deleteAccountDesc')}
            />
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t('profile.deleteMyAccount')}
            </button>
          </section>
        </div>
      </div>

      <Modal
        open={deleteOpen}
        onClose={closeDeleteModal}
        title={t('profile.deleteTitle')}
        description={t('profile.deleteDesc')}
        size="sm"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <div>
            <label htmlFor="delete-password" className="field-label">
              {t('profile.currentPassword')}
            </label>
            <input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              required
              autoFocus
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              className="field-input"
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeDeleteModal}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={deleteAccount.isPending || !deletePassword}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Spinner pending={deleteAccount.isPending} icon={Trash2} />
              {deleteAccount.isPending ? t('profile.deleting') : t('profile.deleteConfirm')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
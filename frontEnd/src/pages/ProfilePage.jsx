import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BadgeCheck,
  Building2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Modal } from '../components/ui/Modal'
import { useProfile, useDeleteAccount, useUpdatePassword, useUpdateProfile } from '../hooks/useProfile'
import { getErrorMessage } from '../lib/api'
import { formatDate, initials } from '../lib/format'
import { roleLabel } from '../lib/enums'

export function ProfilePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const profileQuery = useProfile()
  const updateProfile = useUpdateProfile()
  const updatePassword = useUpdatePassword()
  const deleteAccount = useDeleteAccount()

  const profile = profileQuery.data

  const [form, setForm] = useState(() => ({
    name: profile?.name || '',
    email: profile?.email || '',
    phone: profile?.phone || '',
    headline: profile?.headline || '',
    location: profile?.location || '',
    website: profile?.website || '',
    bio: profile?.bio || '',
  }))
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    password: '',
    password_confirmation: '',
  })
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function updatePasswordField(field, value) {
    setPasswordForm((current) => ({ ...current, [field]: value }))
  }

  async function handleProfileSubmit(event) {
    event.preventDefault()

    if (!form.name.trim() || !form.email.trim()) {
      toast.error(t('profile.nameEmailRequired'))
      return
    }

    try {
      await updateProfile.mutateAsync({
        name: form.name.trim(),
        email: form.email.trim(),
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

  async function handlePasswordSubmit(event) {
    event.preventDefault()

    if (passwordForm.password !== passwordForm.password_confirmation) {
      toast.error(t('profile.newPasswordsMismatch'))
      return
    }

    try {
      await updatePassword.mutateAsync(passwordForm)
      setPasswordForm({ current_password: '', password: '', password_confirmation: '' })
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
        <div className="card flex items-center justify-center gap-2 px-6 py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          {t('profile.loading')}
        </div>
      </div>
    )
  }

  return (
    <div className="container-page max-w-5xl py-8">
      <div className="card overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-brand-600 via-brand-500 to-accent-500" />
        <div className="flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <span className="-mt-10 flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl font-bold text-brand-700 shadow-md ring-1 ring-slate-200">
              {initials(profile.name)}
            </span>
            <div className="pb-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{profile.name}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {profile.headline || t('profile.headlinePlaceholder')}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-brand-700">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {roleLabel(t, profile)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  {profile.email}
                </span>
                {profile.location ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {profile.location}
                  </span>
                ) : null}
                {profile.created_at ? (
                  <span>{t('profile.memberSince', { date: formatDate(profile.created_at) })}</span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <form onSubmit={handleProfileSubmit} className="card p-6">
          <div className="flex items-center gap-2">
            <UserRound className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-semibold text-slate-900">{t('profile.personalInfo')}</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {t('profile.personalInfoDesc')}
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-name" className="field-label">
                {t('profile.fullName')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-name"
                type="text"
                required
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="profile-email" className="field-label">
                {t('profile.email')} <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-email"
                type="email"
                required
                value={form.email}
                onChange={(event) => update('email', event.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className="field-label">
                {t('profile.phone')}
              </label>
              <input
                id="profile-phone"
                type="tel"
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
              <p className="mt-1 text-xs text-slate-400">{form.bio.length}/2000</p>
            </div>
          </div>

          <button
            type="submit"
            disabled={updateProfile.isPending}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {updateProfile.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {updateProfile.isPending ? t('profile.saving') : t('profile.saveChanges')}
          </button>
        </form>

        <div className="space-y-6">
          {profile.organizations?.length ? (
            <section className="card p-6">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-brand-600" />
                <h2 className="text-base font-semibold text-slate-900">{t('profile.organizations')}</h2>
              </div>
              <ul className="mt-4 space-y-3">
                {profile.organizations.map((organization) => (
                  <li
                    key={organization.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5"
                  >
                    <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
                    <span className="truncate text-sm font-medium text-slate-700">
                      {organization.name}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <form onSubmit={handlePasswordSubmit} className="card p-6">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-semibold text-slate-900">{t('profile.password')}</h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">{t('profile.passwordHint')}</p>

            <div className="mt-4 space-y-4">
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
                  value={passwordForm.password_confirmation}
                  onChange={(event) =>
                    updatePasswordField('password_confirmation', event.target.value)
                  }
                  className="field-input"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={updatePassword.isPending}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {updatePassword.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {updatePassword.isPending ? t('profile.updating') : t('profile.updatePassword')}
            </button>
          </form>

          <section className="card border-rose-200 p-6">
            <div className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-rose-600" />
              <h2 className="text-base font-semibold text-slate-900">{t('profile.deleteAccount')}</h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {t('profile.deleteAccountDesc')}
            </p>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
              {t('profile.deleteMyAccount')}
            </button>
          </section>
        </div>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false)
          setDeletePassword('')
        }}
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
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              className="field-input"
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setDeleteOpen(false)
                setDeletePassword('')
              }}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={deleteAccount.isPending || !deletePassword}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {deleteAccount.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {deleteAccount.isPending ? t('profile.deleting') : t('profile.deleteConfirm')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

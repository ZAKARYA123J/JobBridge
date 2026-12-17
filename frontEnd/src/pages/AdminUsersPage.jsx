import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Building2,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Badge } from '../components/ui/Badge'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Modal } from '../components/ui/Modal'
import { Pagination } from '../components/ui/Pagination'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { PageLoader } from '../components/ui/Spinner'
import { UserAvatar } from '../components/ui/UserAvatar'
import {
  useAdminUsers,
  useCreateAdminUser,
  useDeleteAdminUser,
  useUpdateAdminUser,
} from '../hooks/useAdmin'
import { getErrorMessage } from '../lib/api'
import { cn, formatDate } from '../lib/format'
import { enumLabel } from '../lib/enums'
import { useAuthStore } from '../stores/authStore'

const roleTone = {
  ADMIN: 'bg-violet-50 text-violet-700 ring-violet-200',
  RECRUITER: 'bg-brand-50 text-brand-700 ring-brand-200',
  CANDIDATE: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
}

const roleOptions = ['', 'CANDIDATE', 'RECRUITER', 'ADMIN']

export function AdminUsersPage() {
  const { t } = useTranslation()
  const currentUser = useAuthStore((state) => state.user)
  const [searchParams, setSearchParams] = useSearchParams()
  const roleParam = searchParams.get('role') || ''
  const role = roleOptions.includes(roleParam) ? roleParam : ''
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(null)
  const searchTimeout = useRef(null)

  const usersQuery = useAdminUsers({ search: debouncedSearch, role, page })
  const createUser = useCreateAdminUser()
  const updateUser = useUpdateAdminUser()
  const deleteUser = useDeleteAdminUser()

  const users = usersQuery.data?.data || []
  const meta = usersQuery.data?.meta

  function handleRoleChange(nextRole) {
    setPage(1)
    setSearchParams(nextRole ? { role: nextRole } : {})
  }

  function handleSearchChange(value) {
    setSearch(value)
    window.clearTimeout(searchTimeout.current)
    searchTimeout.current = window.setTimeout(() => {
      setDebouncedSearch(value)
      setPage(1)
    }, 300)
  }

  function openCreateForm() {
    setEditingUser(null)
    setFormOpen(true)
  }

  function openEditForm(member) {
    setEditingUser(member)
    setFormOpen(true)
  }

  function closeForm() {
    if (createUser.isPending || updateUser.isPending) return
    setFormOpen(false)
    setEditingUser(null)
  }

  async function handleSave(payload) {
    try {
      if (editingUser) {
        await updateUser.mutateAsync({ id: editingUser.id, payload })
        toast.success(t('adminUsers.updated'))
      } else {
        await createUser.mutateAsync(payload)
        toast.success(t('adminUsers.created'))
      }
      setFormOpen(false)
      setEditingUser(null)
    } catch (error) {
      toast.error(getErrorMessage(error, t('adminUsers.saveError')))
    }
  }

  function handleDelete(member) {
    setConfirmDeleteUser(member)
  }

  async function confirmDelete() {
    if (!confirmDeleteUser) return
    try {
      await deleteUser.mutateAsync(confirmDeleteUser.id)
      toast.success(t('adminUsers.deleted'))
      if (users.length === 1 && page > 1) setPage(page - 1)
      setConfirmDeleteUser(null)
    } catch (error) {
      toast.error(getErrorMessage(error, t('adminUsers.deleteError')))
    }
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
            {t('adminUsers.eyebrow')}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t('adminUsers.title')}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {meta ? t('adminUsers.summary', { count: meta.total }) : t('adminUsers.description')}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          {t('adminUsers.newUser')}
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {roleOptions.map((option) => (
            <button
              key={option || 'ALL'}
              type="button"
              aria-pressed={role === option}
              onClick={() => handleRoleChange(option)}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                role === option
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
              )}
            >
              {option ? enumLabel(t, 'role', option) : t('common.all')}
            </button>
          ))}
        </div>
        <div className="relative lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            aria-label={t('adminUsers.searchPlaceholder')}
            onChange={(event) => handleSearchChange(event.target.value)}
            placeholder={t('adminUsers.searchPlaceholder')}
            className="field-input pl-9"
          />
        </div>
      </div>

      <div className="mt-5">
        {usersQuery.isLoading ? (
          <PageLoader />
        ) : usersQuery.isError ? (
          <QueryErrorState onRetry={() => usersQuery.refetch()} />
        ) : users.length === 0 ? (
          <EmptyState
            icon={UserRound}
            title={t('adminUsers.emptyTitle')}
            description={t('adminUsers.emptyDesc')}
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50/80">
                  <tr className="text-xs uppercase tracking-wide text-slate-500">
                    <th scope="col" className="px-5 py-3 font-semibold">{t('adminUsers.colUser')}</th>
                    <th scope="col" className="px-4 py-3 font-semibold">{t('adminUsers.colRole')}</th>
                    <th scope="col" className="px-4 py-3 font-semibold">{t('adminUsers.colActivity')}</th>
                    <th scope="col" className="px-4 py-3 font-semibold">{t('adminUsers.colJoined')}</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">{t('adminUsers.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {users.map((member) => {
                    const isSelf = currentUser?.id === member.id

                    return (
                      <tr key={member.id} className="hover:bg-slate-50/70">
                        <td className="max-w-xs px-5 py-3.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <UserAvatar
                              user={member}
                              shape="rounded"
                              className="h-9 w-9 bg-slate-100 text-xs font-bold text-slate-600"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="truncate font-semibold text-slate-800">{member.name}</p>
                                {isSelf ? (
                                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-500">
                                    {t('adminUsers.you')}
                                  </span>
                                ) : null}
                              </div>
                              <p className="truncate text-xs text-slate-500">{member.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={roleTone[member.role]}>
                            {enumLabel(t, 'role', member.role, member.role_label)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <FileText className="h-3.5 w-3.5 text-slate-400" />
                              {t('adminUsers.applicationsCount', { count: member.applications_count ?? 0 })}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="h-3.5 w-3.5 text-slate-400" />
                              {t('adminUsers.organizationsCount', { count: member.organizations_count ?? 0 })}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                          {formatDate(member.created_at)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEditForm(member)}
                              aria-label={t('adminUsers.editUser')}
                              title={t('adminUsers.editUser')}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(member)}
                              disabled={isSelf || deleteUser.isPending}
                              aria-label={t('adminUsers.deleteUser')}
                              title={t('adminUsers.deleteUser')}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {meta ? <Pagination meta={meta} onPageChange={setPage} className="mt-8" /> : null}
      </div>

      <UserFormModal
        key={`${formOpen ? 'open' : 'closed'}-${editingUser?.id ?? 'new'}`}
        open={formOpen}
        user={editingUser}
        currentUserId={currentUser?.id}
        saving={createUser.isPending || updateUser.isPending}
        onClose={closeForm}
        onSubmit={handleSave}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteUser)}
        onClose={() => setConfirmDeleteUser(null)}
        onConfirm={confirmDelete}
        title={t('common.confirmDelete')}
        description={t('adminUsers.deleteConfirm', { name: confirmDeleteUser?.name || '' })}
        confirmLabel={t('adminUsers.deleteUser')}
        loading={deleteUser.isPending}
      />
    </div>
  )
}

const emptyForm = {
  name: '',
  email: '',
  password: '',
  password_confirmation: '',
  role: 'CANDIDATE',
  phone: '',
  headline: '',
  location: '',
  website: '',
  bio: '',
}

function buildForm(user) {
  if (!user) return emptyForm

  return {
    name: user.name || '',
    email: user.email || '',
    password: '',
    password_confirmation: '',
    role: user.role || 'CANDIDATE',
    phone: user.phone || '',
    headline: user.headline || '',
    location: user.location || '',
    website: user.website || '',
    bio: user.bio || '',
  }
}

function UserFormModal({ open, user, currentUserId, saving, onClose, onSubmit }) {
  const { t } = useTranslation()
  const [form, setForm] = useState(() => buildForm(user))

  const isEditing = Boolean(user)
  const isSelf = user?.id === currentUserId

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!form.name.trim() || !form.email.trim()) {
      toast.error(t('adminUsers.nameEmailRequired'))
      return
    }

    if (!isEditing && !form.password) {
      toast.error(t('adminUsers.passwordRequired'))
      return
    }

    if (form.password !== form.password_confirmation) {
      toast.error(t('adminUsers.passwordMismatch'))
      return
    }

    const payload = { ...form }
    if (isEditing) {
      delete payload.email
      if (!payload.password) {
        delete payload.password
        delete payload.password_confirmation
      }
    }

    await onSubmit(payload)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEditing ? t('adminUsers.editTitle') : t('adminUsers.createTitle')}
      description={isEditing ? t('adminUsers.editDesc') : t('adminUsers.createDesc')}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="admin-user-name" className="field-label">
              {t('adminUsers.name')}
            </label>
            <input
              id="admin-user-name"
              className="field-input"
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="admin-user-email" className="field-label">
              {t('adminUsers.email')}
            </label>
            <input
              id="admin-user-email"
              type="email"
              className="field-input disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
              value={form.email}
              onChange={(event) => updateField('email', event.target.value)}
              disabled={isEditing}
              aria-describedby={isEditing ? 'admin-user-email-hint' : undefined}
              required={!isEditing}
            />
            {isEditing ? (
              <p id="admin-user-email-hint" className="mt-1 text-xs text-slate-400">
                {t('adminUsers.emailReadOnly')}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="admin-user-role" className="field-label">
              {t('adminUsers.role')}
            </label>
            <select
              id="admin-user-role"
              className="field-select"
              value={form.role}
              onChange={(event) => updateField('role', event.target.value)}
              disabled={isSelf}
            >
              <option value="CANDIDATE">{t('enums.role.CANDIDATE')}</option>
              <option value="RECRUITER">{t('enums.role.RECRUITER')}</option>
              {form.role === 'ADMIN' ? (
                <option value="ADMIN">{t('enums.role.ADMIN')}</option>
              ) : null}
            </select>
            {isSelf ? (
              <p className="mt-1 text-xs text-slate-500">{t('adminUsers.ownRoleHint')}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="admin-user-phone" className="field-label">
              {t('adminUsers.phone')} <span className="text-slate-400">({t('common.optional')})</span>
            </label>
            <input
              id="admin-user-phone"
              className="field-input"
              value={form.phone}
              onChange={(event) => updateField('phone', event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="admin-user-password" className="field-label">
              {isEditing ? t('adminUsers.newPassword') : t('adminUsers.password')}{' '}
              {isEditing ? <span className="text-slate-400">({t('common.optional')})</span> : null}
            </label>
            <input
              id="admin-user-password"
              type="password"
              minLength={8}
              className="field-input"
              value={form.password}
              onChange={(event) => updateField('password', event.target.value)}
              autoComplete="new-password"
              required={!isEditing}
            />
          </div>
          <div>
            <label htmlFor="admin-user-password-confirmation" className="field-label">
              {t('adminUsers.confirmPassword')}
            </label>
            <input
              id="admin-user-password-confirmation"
              type="password"
              className="field-input"
              value={form.password_confirmation}
              onChange={(event) => updateField('password_confirmation', event.target.value)}
              autoComplete="new-password"
              required={!isEditing || Boolean(form.password)}
            />
          </div>
          <div>
            <label htmlFor="admin-user-location" className="field-label">
              {t('adminUsers.location')} <span className="text-slate-400">({t('common.optional')})</span>
            </label>
            <input
              id="admin-user-location"
              className="field-input"
              value={form.location}
              onChange={(event) => updateField('location', event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="admin-user-website" className="field-label">
              {t('adminUsers.website')} <span className="text-slate-400">({t('common.optional')})</span>
            </label>
            <input
              id="admin-user-website"
              type="url"
              className="field-input"
              placeholder="https://"
              value={form.website}
              onChange={(event) => updateField('website', event.target.value)}
            />
          </div>
        </div>

        <div>
          <label htmlFor="admin-user-headline" className="field-label">
            {t('adminUsers.headline')} <span className="text-slate-400">({t('common.optional')})</span>
          </label>
          <input
            id="admin-user-headline"
            className="field-input"
            value={form.headline}
            onChange={(event) => updateField('headline', event.target.value)}
          />
        </div>

        <div>
          <label htmlFor="admin-user-bio" className="field-label">
            {t('adminUsers.bio')} <span className="text-slate-400">({t('common.optional')})</span>
          </label>
          <textarea
            id="admin-user-bio"
            className="field-textarea"
            value={form.bio}
            onChange={(event) => updateField('bio', event.target.value)}
          />
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            <Users className="h-4 w-4" />
            {saving ? t('common.saving') : isEditing ? t('adminUsers.saveChanges') : t('adminUsers.createUser')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, Check, Loader2, Save, Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import { PageLoader } from '../components/ui/Spinner'
import { EmptyState } from '../components/ui/EmptyState'
import { useCatalog } from '../hooks/useCatalog'
import { useCreateOffer, useOffer, useUpdateOffer } from '../hooks/useOffers'
import { useAuthStore } from '../stores/authStore'
import { getErrorMessage } from '../lib/api'
import { cn } from '../lib/format'

const emptyTraining = {
  provider: '',
  format: '',
  level: '',
  duration_hours: '',
  price: '',
  is_free: false,
  certificate: false,
  start_date: '',
  end_date: '',
  enrollment_url: '',
}

const initialForm = {
  organization_id: '',
  type: 'JOB',
  title: '',
  summary: '',
  description: '',
  contract_type: '',
  work_mode: '',
  experience: '',
  pay_min: '',
  pay_max: '',
  pay_period: 'MONTH',
  duration_months: '',
  city_id: '',
  sector_id: '',
  status: 'DRAFT',
  expires_at: '',
  skills: [],
  training: { ...emptyTraining },
}

function toNumber(value) {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function toInt(value) {
  const number = toNumber(value)
  return number === null ? null : Math.round(number)
}

export function OfferFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const { data: catalog, isLoading: catalogLoading } = useCatalog()
  const offerQuery = useOffer(id)
  const createOffer = useCreateOffer()
  const updateOffer = useUpdateOffer()
  const [form, setForm] = useState(initialForm)
  const [initialized, setInitialized] = useState(false)

  const organizations = useMemo(() => {
    const owned = user?.organizations || []
    if (owned.length) return owned
    return catalog?.organizations || []
  }, [user, catalog])

  useEffect(() => {
    if (!isEdit && !form.organization_id && organizations.length) {
      setForm((current) => ({ ...current, organization_id: String(organizations[0].id) }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizations, isEdit])

  useEffect(() => {
    if (isEdit && offerQuery.data && !initialized) {
      const offer = offerQuery.data
      setForm({
        organization_id: String(offer.organization_id ?? offer.organization?.id ?? ''),
        type: offer.type || 'JOB',
        title: offer.title || '',
        summary: offer.summary || '',
        description: offer.description || '',
        contract_type: offer.contract_type || '',
        work_mode: offer.work_mode || '',
        experience: offer.experience || '',
        pay_min: offer.pay_min ?? '',
        pay_max: offer.pay_max ?? '',
        pay_period: offer.pay_period || 'MONTH',
        duration_months: offer.duration_months ?? '',
        city_id: offer.city?.id ? String(offer.city.id) : '',
        sector_id: offer.sector?.id ? String(offer.sector.id) : '',
        status: offer.status || 'DRAFT',
        expires_at: offer.expires_at ? offer.expires_at.slice(0, 10) : '',
        skills: offer.skills?.map((skill) => skill.id) || [],
        training: offer.training_detail
          ? {
              provider: offer.training_detail.provider || '',
              format: offer.training_detail.format || '',
              level: offer.training_detail.level || '',
              duration_hours: offer.training_detail.duration_hours ?? '',
              price: offer.training_detail.price ?? '',
              is_free: Boolean(offer.training_detail.is_free),
              certificate: Boolean(offer.training_detail.certificate),
              start_date: offer.training_detail.start_date || '',
              end_date: offer.training_detail.end_date || '',
              enrollment_url: offer.training_detail.enrollment_url || '',
            }
          : { ...emptyTraining },
      })
      setInitialized(true)
    }
  }, [isEdit, offerQuery.data, initialized])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function updateTraining(field, value) {
    setForm((current) => ({
      ...current,
      training: { ...current.training, [field]: value },
    }))
  }

  function toggleSkill(skillId) {
    setForm((current) => ({
      ...current,
      skills: current.skills.includes(skillId)
        ? current.skills.filter((idValue) => idValue !== skillId)
        : [...current.skills, skillId],
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!form.title.trim()) {
      toast.error('Please give your offer a title.')
      return
    }
    if (!form.organization_id) {
      toast.error('Please choose the organization posting this offer.')
      return
    }
    if (form.pay_min && form.pay_max && Number(form.pay_min) > Number(form.pay_max)) {
      toast.error('Maximum salary must be greater than or equal to the minimum.')
      return
    }

    const isTraining = form.type === 'TRAINING'
    const payload = {
      organization_id: Number(form.organization_id),
      type: form.type,
      title: form.title.trim(),
      summary: form.summary || null,
      description: form.description || null,
      contract_type: isTraining ? null : form.contract_type || null,
      work_mode: form.work_mode || null,
      experience: form.experience || null,
      pay_min: isTraining ? null : toNumber(form.pay_min),
      pay_max: isTraining ? null : toNumber(form.pay_max),
      pay_period: isTraining || (!form.pay_min && !form.pay_max) ? null : form.pay_period,
      duration_months: isTraining ? toInt(form.duration_months) : null,
      city_id: toInt(form.city_id),
      sector_id: toInt(form.sector_id),
      status: form.status,
      expires_at: form.expires_at || null,
      skills: form.skills,
    }

    if (isTraining) {
      const training = form.training
      payload.training = {
        provider: training.provider || null,
        format: training.format || null,
        level: training.level || null,
        duration_hours: toInt(training.duration_hours),
        price: training.is_free ? 0 : toNumber(training.price),
        is_free: Boolean(training.is_free),
        certificate: Boolean(training.certificate),
        start_date: training.start_date || null,
        end_date: training.end_date || null,
        enrollment_url: training.enrollment_url || null,
      }
    }

    try {
      if (isEdit) {
        await updateOffer.mutateAsync({ id, ...payload })
        toast.success('Offer updated.')
      } else {
        await createOffer.mutateAsync(payload)
        toast.success(form.status === 'PUBLISHED' ? 'Offer published!' : 'Draft saved.')
      }
      navigate('/recruiter/offers')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save this offer.'))
    }
  }

  if (catalogLoading || (isEdit && offerQuery.isLoading)) return <PageLoader />

  if (isEdit && offerQuery.isError) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="Offer not found"
          description="You may not have access to this offer, or it was deleted."
          action={
            <Link to="/recruiter/offers" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
              Back to my offers
            </Link>
          }
        />
      </div>
    )
  }

  const isTraining = form.type === 'TRAINING'
  const saving = createOffer.isPending || updateOffer.isPending

  return (
    <div className="container-page py-8">
      <Link
        to="/recruiter/offers"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-brand-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to my offers
      </Link>

      <div className="mt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Recruiter space</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {isEdit ? 'Edit offer' : 'Post a new offer'}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
          {isEdit
            ? 'Update the details below. Changes are visible to candidates as soon as you save.'
            : 'Describe the role clearly, add a salary range and publish when you are ready.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="text-base font-semibold text-slate-900">Basic information</h2>

            <div className="mt-4">
              <span className="field-label">Offer type</span>
              <div className="grid grid-cols-2 gap-2">
                <TypeButton
                  active={form.type === 'JOB'}
                  onClick={() => update('type', 'JOB')}
                  title="Job offer"
                  description="Hire for a role"
                />
                <TypeButton
                  active={form.type === 'TRAINING'}
                  onClick={() => update('type', 'TRAINING')}
                  title="Training"
                  description="Promote a program"
                />
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="offer-title" className="field-label">
                Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="offer-title"
                type="text"
                required
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
                placeholder={isTraining ? 'e.g. Full Stack Web Development Bootcamp' : 'e.g. Senior Laravel Developer'}
                className="field-input"
              />
            </div>

            <div className="mt-4">
              <label htmlFor="offer-summary" className="field-label">
                Short summary
              </label>
              <input
                id="offer-summary"
                type="text"
                maxLength={1000}
                value={form.summary}
                onChange={(event) => update('summary', event.target.value)}
                placeholder="One sentence that captures the opportunity"
                className="field-input"
              />
            </div>

            <div className="mt-4">
              <label htmlFor="offer-description" className="field-label">
                Full description
              </label>
              <textarea
                id="offer-description"
                rows={10}
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                placeholder={
                  isTraining
                    ? 'What will participants learn, who is it for, prerequisites…'
                    : 'Responsibilities, requirements, benefits, team…'
                }
                className="field-textarea"
              />
            </div>
          </section>

          <section className="card p-6">
            <h2 className="text-base font-semibold text-slate-900">Location & conditions</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Select
                id="offer-city"
                label="City"
                value={form.city_id}
                onChange={(value) => update('city_id', value)}
                placeholder="Select a city"
                options={catalog?.cities?.map((city) => ({ value: city.id, label: city.name }))}
              />
              <Select
                id="offer-sector"
                label="Sector"
                value={form.sector_id}
                onChange={(value) => update('sector_id', value)}
                placeholder="Select a sector"
                options={catalog?.sectors?.map((sector) => ({ value: sector.id, label: sector.name }))}
              />
              <Select
                id="offer-work-mode"
                label="Work mode"
                value={form.work_mode}
                onChange={(value) => update('work_mode', value)}
                placeholder="Select work mode"
                options={catalog?.work_modes?.map((option) => ({ value: option.value, label: option.label }))}
              />
              <Select
                id="offer-experience"
                label="Experience level"
                value={form.experience}
                onChange={(value) => update('experience', value)}
                placeholder="Select level"
                options={catalog?.experience_levels?.map((option) => ({ value: option.value, label: option.label }))}
              />
              {!isTraining ? (
                <Select
                  id="offer-contract"
                  label="Contract type"
                  value={form.contract_type}
                  onChange={(value) => update('contract_type', value)}
                  placeholder="Select contract"
                  options={catalog?.contract_types?.map((option) => ({ value: option.value, label: option.label }))}
                />
              ) : (
                <div>
                  <label htmlFor="offer-duration" className="field-label">
                    Program duration (months)
                  </label>
                  <input
                    id="offer-duration"
                    type="number"
                    min="1"
                    max="120"
                    value={form.duration_months}
                    onChange={(event) => update('duration_months', event.target.value)}
                    className="field-input"
                    placeholder="e.g. 6"
                  />
                </div>
              )}
            </div>

            {!isTraining ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="offer-pay-min" className="field-label">
                    Salary min (MAD)
                  </label>
                  <input
                    id="offer-pay-min"
                    type="number"
                    min="0"
                    step="100"
                    value={form.pay_min}
                    onChange={(event) => update('pay_min', event.target.value)}
                    className="field-input"
                    placeholder="8000"
                  />
                </div>
                <div>
                  <label htmlFor="offer-pay-max" className="field-label">
                    Salary max (MAD)
                  </label>
                  <input
                    id="offer-pay-max"
                    type="number"
                    min="0"
                    step="100"
                    value={form.pay_max}
                    onChange={(event) => update('pay_max', event.target.value)}
                    className="field-input"
                    placeholder="12000"
                  />
                </div>
                <Select
                  id="offer-pay-period"
                  label="Pay period"
                  value={form.pay_period}
                  onChange={(value) => update('pay_period', value)}
                  options={catalog?.pay_periods?.map((option) => ({ value: option.value, label: option.label }))}
                />
              </div>
            ) : null}
          </section>

          <section className="card p-6">
            <h2 className="text-base font-semibold text-slate-900">Skills</h2>
            <p className="mt-1 text-sm text-slate-500">Select up to 20 skills relevant to this offer.</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {catalog?.skills?.map((skill) => {
                const active = form.skills.includes(skill.id)
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => toggleSkill(skill.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition',
                      active
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
                    )}
                  >
                    {active ? <Check className="h-3 w-3" /> : null}
                    {skill.name}
                  </button>
                )
              })}
            </div>
          </section>

          {isTraining ? (
            <section className="card p-6">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-accent-600" />
                Training details
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="training-provider" className="field-label">
                    Provider
                  </label>
                  <input
                    id="training-provider"
                    type="text"
                    value={form.training.provider}
                    onChange={(event) => updateTraining('provider', event.target.value)}
                    className="field-input"
                    placeholder="e.g. JobBridge Academy"
                  />
                </div>
                <Select
                  id="training-format"
                  label="Format"
                  value={form.training.format}
                  onChange={(value) => updateTraining('format', value)}
                  placeholder="Select format"
                  options={catalog?.training_formats?.map((option) => ({ value: option.value, label: option.label }))}
                />
                <Select
                  id="training-level"
                  label="Level"
                  value={form.training.level}
                  onChange={(value) => updateTraining('level', value)}
                  placeholder="Select level"
                  options={catalog?.training_levels?.map((option) => ({ value: option.value, label: option.label }))}
                />
                <div>
                  <label htmlFor="training-hours" className="field-label">
                    Duration (hours)
                  </label>
                  <input
                    id="training-hours"
                    type="number"
                    min="1"
                    value={form.training.duration_hours}
                    onChange={(event) => updateTraining('duration_hours', event.target.value)}
                    className="field-input"
                    placeholder="e.g. 120"
                  />
                </div>
                <div>
                  <label htmlFor="training-price" className="field-label">
                    Price (MAD)
                  </label>
                  <input
                    id="training-price"
                    type="number"
                    min="0"
                    disabled={form.training.is_free}
                    value={form.training.price}
                    onChange={(event) => updateTraining('price', event.target.value)}
                    className="field-input disabled:bg-slate-100"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label htmlFor="training-enrollment" className="field-label">
                    Enrollment URL
                  </label>
                  <input
                    id="training-enrollment"
                    type="url"
                    value={form.training.enrollment_url}
                    onChange={(event) => updateTraining('enrollment_url', event.target.value)}
                    className="field-input"
                    placeholder="https://…"
                  />
                </div>
                <div>
                  <label htmlFor="training-start" className="field-label">
                    Start date
                  </label>
                  <input
                    id="training-start"
                    type="date"
                    value={form.training.start_date}
                    onChange={(event) => updateTraining('start_date', event.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="training-end" className="field-label">
                    End date
                  </label>
                  <input
                    id="training-end"
                    type="date"
                    value={form.training.end_date}
                    onChange={(event) => updateTraining('end_date', event.target.value)}
                    className="field-input"
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-4">
                <Checkbox
                  label="This training is free"
                  checked={form.training.is_free}
                  onChange={(checked) => updateTraining('is_free', checked)}
                />
                <Checkbox
                  label="Certificate included"
                  checked={form.training.certificate}
                  onChange={(checked) => updateTraining('certificate', checked)}
                />
              </div>
            </section>
          ) : null}
        </div>

        <aside className="space-y-5">
          <section className="card p-5 lg:sticky lg:top-24">
            <h2 className="text-base font-semibold text-slate-900">Publishing</h2>

            <div className="mt-4">
              {isEdit ? (
                <div>
                  <span className="field-label">Organization</span>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
                    <Building2 className="h-4 w-4 text-slate-400" />
                    {organizations.find((organization) => String(organization.id) === form.organization_id)
                      ?.name || 'Your organization'}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    The organization of an offer cannot be changed after creation.
                  </p>
                </div>
              ) : (
                <Select
                  id="offer-organization"
                  label="Organization"
                  value={form.organization_id}
                  onChange={(value) => update('organization_id', value)}
                  placeholder="Select organization"
                  options={organizations.map((organization) => ({
                    value: organization.id,
                    label: organization.name,
                  }))}
                />
              )}
            </div>

            <div className="mt-4">
              <label htmlFor="offer-status" className="field-label">
                Status
              </label>
              <select
                id="offer-status"
                value={form.status}
                onChange={(event) => update('status', event.target.value)}
                className="field-select"
              >
                <option value="DRAFT">Draft — only visible to you</option>
                <option value="PUBLISHED">Published — visible to everyone</option>
                <option value="CLOSED">Closed — no longer accepting applications</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>

            <div className="mt-4">
              <label htmlFor="offer-expires" className="field-label">
                Application deadline
              </label>
              <input
                id="offer-expires"
                type="date"
                value={form.expires_at}
                onChange={(event) => update('expires_at', event.target.value)}
                className="field-input"
              />
              <p className="mt-1 text-xs text-slate-500">Leave empty to accept applications indefinitely.</p>
            </div>

            <button
              type="submit"
              disabled={saving || organizations.length === 0}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? 'Saving…' : isEdit ? 'Save changes' : form.status === 'PUBLISHED' ? 'Publish offer' : 'Save offer'}
            </button>

            <Link
              to="/recruiter/offers"
              className="mt-2 inline-flex w-full items-center justify-center rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </Link>

            {organizations.length === 0 ? (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                No organization is linked to your account. Create a recruiter account with an
                organization to post offers.
              </p>
            ) : null}

            <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <p>
                <span className="font-semibold text-slate-700">Tip:</span> offers with a clear salary
                range receive up to 2× more applications.
              </p>
            </div>
          </section>
        </aside>
      </form>
    </div>
  )
}

function TypeButton({ active, onClick, title, description }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-xl border px-4 py-3 text-left transition',
        active ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-300',
      )}
    >
      <p className={cn('text-sm font-semibold', active ? 'text-brand-800' : 'text-slate-700')}>{title}</p>
      <p className="text-xs text-slate-500">{description}</p>
    </button>
  )
}

function Select({ id, label, value, onChange, options = [], placeholder }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <select
        id={id}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        className="field-select"
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function Checkbox({ label, checked, onChange }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
      />
      {label}
    </label>
  )
}

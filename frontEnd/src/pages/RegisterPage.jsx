import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Building2, Eye, EyeOff, GraduationCap, UserRound, UserRoundPlus } from 'lucide-react'
import toast from 'react-hot-toast'
import { AuthShell } from '../components/auth/AuthShell'
import { useAuthStore } from '../stores/authStore'
import { getErrorMessage } from '../lib/api'
import { cn } from '../lib/format'

export function RegisterPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const register = useAuthStore((state) => state.register)
  const user = useAuthStore((state) => state.user)
  const initialRole = searchParams.get('role') === 'RECRUITER' ? 'RECRUITER' : 'CANDIDATE'
  const [role, setRole] = useState(initialRole)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    organization_name: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (user) {
      navigate(user.role === 'CANDIDATE' ? '/dashboard' : '/recruiter', { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (form.password !== form.password_confirmation) {
      toast.error('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        name: form.name,
        email: form.email,
        password: form.password,
        password_confirmation: form.password_confirmation,
        role,
      }
      if (role === 'RECRUITER') payload.organization_name = form.organization_name

      const created = await register(payload)
      toast.success('Your account is ready. Welcome to JobBridge!')
      navigate(created.role === 'CANDIDATE' ? '/dashboard' : '/recruiter', { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not create your account.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join JobBridge as a candidate or a recruiter — it only takes a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
            Log in
          </Link>
        </>
      }
    >
      <div className="mb-5 grid grid-cols-2 gap-2">
        <RoleCard
          active={role === 'CANDIDATE'}
          onClick={() => setRole('CANDIDATE')}
          icon={GraduationCap}
          title="Candidate"
          description="Find jobs & training"
        />
        <RoleCard
          active={role === 'RECRUITER'}
          onClick={() => setRole('RECRUITER')}
          icon={Building2}
          title="Recruiter"
          description="Hire great talent"
        />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="register-name" className="field-label">
            Full name
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            required
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="e.g. Salma Idrissi"
            className="field-input"
          />
        </div>

        {role === 'RECRUITER' ? (
          <div>
            <label htmlFor="register-organization" className="field-label">
              Company / organization name
            </label>
            <input
              id="register-organization"
              type="text"
              required
              value={form.organization_name}
              onChange={(event) => update('organization_name', event.target.value)}
              placeholder="e.g. Atlas Tech"
              className="field-input"
            />
            <p className="mt-1 text-xs text-slate-500">
              You&apos;ll be the owner of this organization and can invite teammates later.
            </p>
          </div>
        ) : null}

        <div>
          <label htmlFor="register-email" className="field-label">
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            placeholder="you@example.com"
            className="field-input"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="register-password" className="field-label">
              Password
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                value={form.password}
                onChange={(event) => update('password', event.target.value)}
                placeholder="Min. 8 characters"
                className="field-input pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((show) => !show)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="register-password-confirmation" className="field-label">
              Confirm password
            </label>
            <input
              id="register-password-confirmation"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={form.password_confirmation}
              onChange={(event) => update('password_confirmation', event.target.value)}
              placeholder="Repeat password"
              className="field-input"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <UserRoundPlus className="h-4 w-4" />
          {submitting ? 'Creating account…' : 'Create account'}
        </button>

        {role === 'CANDIDATE' ? (
          <p className="flex items-start gap-1.5 text-xs text-slate-500">
            <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            By creating an account you agree to apply honestly and keep your profile up to date.
          </p>
        ) : null}
      </form>
    </AuthShell>
  )
}

function RoleCard({ active, onClick, icon: Icon, title, description }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-xl border p-3 text-left transition',
        active
          ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100'
          : 'border-slate-200 bg-white hover:border-slate-300',
      )}
    >
      <Icon className={cn('h-5 w-5', active ? 'text-brand-600' : 'text-slate-400')} />
      <p className={cn('mt-2 text-sm font-semibold', active ? 'text-brand-800' : 'text-slate-700')}>{title}</p>
      <p className="text-xs text-slate-500">{description}</p>
    </button>
  )
}

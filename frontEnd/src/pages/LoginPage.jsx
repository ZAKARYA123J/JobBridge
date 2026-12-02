import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import toast from 'react-hot-toast'
import { AuthShell } from '../components/auth/AuthShell'
import { useAuthStore } from '../stores/authStore'
import { getErrorMessage } from '../lib/api'

const demoAccounts = [
  { label: 'Candidate', email: 'youssef.benali@example.ma' },
  { label: 'Recruiter', email: 'recruteur1@jobbridge.ma' },
  { label: 'Admin', email: 'admin@jobbridge.ma' },
]

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const login = useAuthStore((state) => state.login)
  const user = useAuthStore((state) => state.user)
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const redirectTo = location.state?.from

  useEffect(() => {
    if (user) {
      navigate(redirectTo || (user.role === 'CANDIDATE' ? '/dashboard' : '/recruiter'), {
        replace: true,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    try {
      const loggedIn = await login(form)
      toast.success(`Welcome back, ${loggedIn.name.split(' ')[0]}!`)
      navigate(redirectTo || (loggedIn.role === 'CANDIDATE' ? '/dashboard' : '/recruiter'), {
        replace: true,
      })
    } catch (error) {
      toast.error(getErrorMessage(error, 'Invalid email or password.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to manage your applications, saved offers and job posts."
      footer={
        <>
          New to JobBridge?{' '}
          <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="field-label">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            placeholder="you@example.com"
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="field-label">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder="Your password"
              className="field-input pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((show) => !show)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Demo accounts</p>
        <p className="mt-1 text-xs text-slate-500">
          Password: <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">password</code>
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {demoAccounts.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => setForm({ email: account.email, password: 'password' })}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
            >
              {account.label}
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  )
}

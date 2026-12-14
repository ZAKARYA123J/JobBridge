import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { AuthShell } from '../components/auth/AuthShell'
import { useAuthStore } from '../stores/authStore'
import { getErrorMessage } from '../lib/api'

const demoAccounts = [
  { labelKey: 'login.candidate', email: 'youssef.benali@example.ma' },
  { labelKey: 'login.recruiter', email: 'recruteur1@jobbridge.ma' },
  { labelKey: 'login.admin', email: 'admin@jobbridge.ma' },
]

export function LoginPage() {
  const { t } = useTranslation()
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
      navigate(redirectTo || '/dashboard', {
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
      toast.success(t('login.welcomeToast', { name: loggedIn.name.split(' ')[0] }))
      navigate(redirectTo || '/dashboard', {
        replace: true,
      })
    } catch (error) {
      toast.error(getErrorMessage(error, t('login.error')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      footer={
        <>
          {t('login.newHere')}{' '}
          <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
            {t('login.createAccount')}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="field-label">
            {t('login.email')}
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            placeholder={t('login.emailPlaceholder')}
            className="field-input"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="field-label mb-0">
              {t('login.password')}
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              {t('login.forgotPassword')}
            </Link>
          </div>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder={t('login.passwordPlaceholder')}
              className="field-input pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((show) => !show)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
              aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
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
          {submitting ? t('login.loggingIn') : t('login.submit')}
        </button>
      </form>

      {import.meta.env.DEV ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t('login.demoAccounts')}</p>
          <p className="mt-1 text-xs text-slate-500">
            {t('login.demoPassword')} <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">password</code>
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => setForm({ email: account.email, password: 'password' })}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
              >
                {t(account.labelKey)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </AuthShell>
  )
}

import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Quote } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Brand } from '../Brand'
import { LanguageSwitcher } from '../layout/LanguageSwitcher'

const highlightKeys = ['authShell.highlight1', 'authShell.highlight2', 'authShell.highlight3']

export function AuthShell({ title, subtitle, children, footer }) {
  const { t } = useTranslation()

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-slate-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(59,102,255,0.5),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.25),transparent_50%)]" />
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(ellipse at center, black, transparent 80%)',
          }}
        />

        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-white/20 backdrop-blur">
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
                <path
                  d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-9 0h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm3 5h4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-white">
              Job<span className="text-brand-300">Bridge</span>
            </span>
          </Link>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl font-extrabold leading-[1.15] tracking-tight text-white">
            {t('authShell.headline')}
          </h1>
          <ul className="mt-8 space-y-3">
            {highlightKeys.map((key) => (
              <li key={key} className="flex items-start gap-2.5 text-sm text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
                {t(key)}
              </li>
            ))}
          </ul>
        </div>

        <figure className="relative max-w-md rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
          <Quote className="h-5 w-5 text-brand-300" />
          <blockquote className="mt-2 text-sm leading-6 text-slate-200">
            {t('authShell.quote')}
          </blockquote>
          <figcaption className="mt-3 text-xs font-medium text-slate-400">
            {t('authShell.quoteAuthor')}
          </figcaption>
        </figure>
      </div>

      <div className="flex flex-col">
        <div className="flex items-center justify-between gap-3 px-5 py-5 sm:px-8">
          <Brand className="lg:hidden" />
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitcher />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-slate-500 transition hover:text-brand-600"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('authShell.backToSite')}
            </Link>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-4 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
              <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            </div>
            {children}
            {footer ? <div className="mt-6 text-center text-sm text-slate-500">{footer}</div> : null}
          </div>
        </div>
      </div>
    </div>
  )
}

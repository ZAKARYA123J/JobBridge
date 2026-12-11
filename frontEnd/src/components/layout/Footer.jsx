import { Link } from 'react-router-dom'
import { BriefcaseBusiness, Globe2, Share2, Mail } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const currentYear = new Date().getFullYear()

export function Footer() {
  const { t } = useTranslation()

  return (
    <footer className="mt-20 border-t border-slate-200 bg-white">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white">
              <BriefcaseBusiness className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Job<span className="text-brand-600">Bridge</span>
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-6 text-slate-500">
            {t('footer.tagline')}
          </p>
        </div>

        <FooterColumn
          title={t('footer.explore')}
          links={[
            { to: '/jobs', label: t('footer.findJob') },
            { to: '/trainings', label: t('footer.trainingPrograms') },
            { to: '/companies', label: t('footer.companies') },
          ]}
        />
        <FooterColumn
          title={t('footer.forRecruiters')}
          links={[
            { to: '/register?role=RECRUITER', label: t('footer.createRecruiterAccount') },
            { to: '/recruiter/offers/new', label: t('footer.postOffer') },
            { to: '/dashboard', label: t('footer.recruiterDashboard') },
          ]}
        />

        <div>
          <h3 className="text-sm font-semibold text-slate-900">{t('footer.stayInTouch')}</h3>
          <p className="mt-3 text-sm text-slate-500">{t('footer.feedback')}</p>
          <a
            href="mailto:zakaryabaouali255@gmail.com"
            className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            <Mail className="h-4 w-4" />
            zakaryabaouali255@gmail.com
          </a>
          <div className="mt-4 flex items-center gap-2">
            <SocialLink label="LinkedIn">
              <Share2 className="h-4 w-4" />
            </SocialLink>
            <SocialLink label="Website">
              <Globe2 className="h-4 w-4" />
            </SocialLink>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-slate-500 sm:flex-row">
          <p>{t('footer.rights', { year: currentYear })}</p>
          <p>{t('footer.madeIn')}</p>
        </div>
      </div>
    </footer>
  )
}

function FooterColumn({ title, links }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.to + link.label}>
            <Link to={link.to} className="text-sm text-slate-500 transition hover:text-brand-600">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SocialLink({ label, children }) {
  return (
    <a
      href="#"
      aria-label={label}
      onClick={(event) => event.preventDefault()}
      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-brand-200 hover:text-brand-600"
    >
      {children}
    </a>
  )
}

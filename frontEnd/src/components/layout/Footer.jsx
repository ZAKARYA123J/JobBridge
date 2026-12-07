import { Link } from 'react-router-dom'
import { BriefcaseBusiness, Globe2, Share2, Mail } from 'lucide-react'

const currentYear = new Date().getFullYear()

export function Footer() {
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
            The bridge between ambitious talent and the companies building tomorrow&apos;s Morocco.
          </p>
        </div>

        <FooterColumn
          title="Explore"
          links={[
            { to: '/jobs', label: 'Find a job' },
            { to: '/trainings', label: 'Training programs' },
            { to: '/companies', label: 'Companies' },
          ]}
        />
        <FooterColumn
          title="For recruiters"
          links={[
            { to: '/register?role=RECRUITER', label: 'Create a recruiter account' },
            { to: '/recruiter/offers/new', label: 'Post an offer' },
            { to: '/dashboard', label: 'Recruiter dashboard' },
          ]}
        />

        <div>
          <h3 className="text-sm font-semibold text-slate-900">Stay in touch</h3>
          <p className="mt-3 text-sm text-slate-500">Questions or feedback? We&apos;d love to hear from you.</p>
          <a
            href="mailto:hello@jobbridge.ma"
            className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            <Mail className="h-4 w-4" />
            hello@jobbridge.ma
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
          <p>© {currentYear} JobBridge. All rights reserved.</p>
          <p>Made with care in Morocco.</p>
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

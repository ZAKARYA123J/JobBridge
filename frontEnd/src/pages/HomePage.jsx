import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  Building2,
  GraduationCap,
  MapPin,
  Search,
  Sparkles,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import heroBackground from '../assets/image2.png'
import { OfferCard } from '../components/offers/OfferCard'
import { Spinner } from '../components/ui/Spinner'
import { useCatalog } from '../hooks/useCatalog'
import { useOffers } from '../hooks/useOffers'
import heroIllustration from '../assets/Illustration.png'
export function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState('')
  const [cityId, setCityId] = useState('')
  const { data: catalog } = useCatalog()
  const jobsQuery = useOffers({ per_page: 6, type: 'JOB', sort: 'latest' })
  const internshipsQuery = useOffers({ per_page: 3, type: 'INTERNSHIP', sort: 'latest' })
  const popularSearches = t('home.popularSearches', { returnObjects: true })
  const popularTerms = Array.isArray(popularSearches) ? popularSearches : []

  function handleSearch(event) {
    event.preventDefault()
    const params = new URLSearchParams()
    if (keyword.trim()) params.set('q', keyword.trim())
    if (cityId) params.set('city_id', cityId)
    navigate(`/jobs${params.toString() ? `?${params}` : ''}`)
  }

  return (
    <div>
     <section className="bg-slate-50">
  <div className="container-page py-14 sm:py-20">
    <div className="grid items-center gap-10 lg:grid-cols-2">
      {/* Left: text + search */}
      <div>
        <h1 className="text-4xl font-medium leading-[1.15] tracking-tight text-slate-900 sm:text-5xl">
          {t('home.heroTitlePrefix')}{' '}
          <span className="text-brand-600">{t('home.heroTitleHighlight')}</span>
        </h1>
        <p className="mt-5 max-w-md text-sm leading-6 text-slate-500">
          {t('home.heroSubtitle')}
        </p>

        <form onSubmit={handleSearch} className="mt-8 max-w-xl">
          <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-2 shadow-sm sm:flex-row sm:items-center sm:gap-0">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-600" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={t('home.searchPlaceholder')}
                aria-label={t('home.searchAria')}
                className="w-full bg-transparent py-3 pl-11 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>

            <div className="hidden h-8 w-px bg-slate-200 sm:block" />

            <div className="relative sm:w-48">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-600" />
              <select
                value={cityId}
                onChange={(e) => setCityId(e.target.value)}
                aria-label={t('home.cityAria')}
                className="w-full appearance-none bg-transparent py-3 pl-11 pr-3 text-sm text-slate-600 outline-none"
              >
                <option value="">{t('home.allCities')}</option>
                {catalog?.cities?.map((city) => (
                  <option key={city.id} value={city.id}>{city.name}</option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="rounded-md bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              {t('home.searchButton')}
            </button>
          </div>
        </form>

        <p className="mt-4 text-xs text-slate-500">
          {t('home.popular')}{' '}
          {popularTerms.map((term, i) => (
            <span key={term}>
              <button
                type="button"
                onClick={() => navigate(`/jobs?q=${encodeURIComponent(term)}`)}
                className="text-slate-700 hover:text-brand-600"
              >
                {term}
              </button>
              {i < popularTerms.length - 1 ? ', ' : ''}
            </span>
          ))}
        </p>
      </div>

      {/* Right: illustration */}
      <div className="hidden justify-end lg:flex">
        <img
          src={heroIllustration}
          alt=""
          aria-hidden="true"
          className="w-full max-w-[560px] object-contain"
        />
      </div>
    </div>

    {/* Stats */}
    <dl className="mt-14 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <HeroStat icon={Briefcase} value={jobsQuery.data?.meta?.total ?? '—'} label={t('home.statLiveJobs')} />
      <HeroStat icon={GraduationCap} value={internshipsQuery.data?.meta?.total ?? '—'} label={t('home.statInternships')} />
      <HeroStat icon={Building2} value={catalog?.organizations?.length ?? '—'} label={t('home.statCompanies')} />
      <HeroStat icon={Users} value="1k+" label={t('home.statCandidates')} />
    </dl>
  </div>
</section>

      <section className="container-page py-16">
        <SectionHeading
          eyebrow={t('home.latestEyebrow')}
          title={t('home.featuredJobs')}
          description={t('home.featuredJobsDesc')}
          action={{ to: '/jobs', label: t('home.browseAllJobs') }}
        />

        {jobsQuery.isLoading ? (
          <Spinner />
        ) : jobsQuery.isError ? (
          <p className="text-sm text-rose-600">{t('home.jobsError')}</p>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jobsQuery.data?.data?.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        )}
      </section>

      <section className="bg-white py-16">
        <div className="container-page">
          <SectionHeading
            eyebrow={t('home.internshipEyebrow')}
            title={t('home.internshipTitle')}
            description={t('home.internshipDesc')}
            action={{ to: '/internships', label: t('home.exploreInternships') }}
          />
          {internshipsQuery.isLoading ? (
            <Spinner />
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {internshipsQuery.data?.data?.map((offer) => (
                <OfferCard key={offer.id} offer={offer} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="container-page py-16">
        <SectionHeading
          eyebrow={t('home.sectorEyebrow')}
          title={t('home.sectorTitle')}
          description={t('home.sectorDesc')}
        />
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {catalog?.sectors?.slice(0, 12).map((sector) => (
            <Link
              key={sector.id}
              to={`/jobs?sector_id=${sector.id}`}
              className="card group flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                <Briefcase className="h-5 w-5" />
              </span>
              <span className="text-sm font-semibold text-slate-700 group-hover:text-brand-700">
                {sector.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="container-page">
          <div className="grid gap-6 md:grid-cols-3">
            <Step
              icon={Search}
              step="01"
              title={t('home.stepDiscover')}
              description={t('home.stepDiscoverDesc')}
            />
            <Step
              icon={Bookmark}
              step="02"
              title={t('home.stepShortlist')}
              description={t('home.stepShortlistDesc')}
            />
            <Step
              icon={Users}
              step="03"
              title={t('home.stepHired')}
              description={t('home.stepHiredDesc')}
            />
          </div>
        </div>
      </section>

      <section className="container-page pb-4">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 px-6 py-14 text-center shadow-xl sm:px-12">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-accent-400/20 blur-2xl" />
          <h2 className="relative text-2xl font-bold text-white sm:text-3xl">{t('home.ctaTitle')}</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-sm leading-6 text-brand-100">
            {t('home.ctaDesc')}
          </p>
          <div className="relative mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/register?role=RECRUITER"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-brand-700 shadow-sm transition hover:bg-brand-50"
            >
              {t('home.startHiring')}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              {t('home.browseOffers')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

function HeroStat({ icon: Icon, value, label }) {
  return (
    <div className="flex items-center gap-4 rounded-lg bg-white p-4 shadow-sm transition hover:shadow-md">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-600">
        <Icon className="h-6 w-6" />
      </span>
      <div>
        <dd className="text-lg font-medium text-slate-900">{value}</dd>
        <dt className="text-sm text-slate-500">{label}</dt>
      </div>
    </div>
  )
}

function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{eyebrow}</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h2>
        {description ? <p className="mt-2 text-sm text-slate-500">{description}</p> : null}
      </div>
      {action ? (
        <Link
          to={action.to}
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-600 transition hover:text-brand-700"
        >
          {action.label}
          <ArrowRight className="h-4 w-4" />
        </Link>
      ) : null}
    </div>
  )
}

function Step({ icon: Icon, step, title, description }) {
  return (
    <div className="card relative p-6">
      <span className="absolute right-5 top-5 text-3xl font-black text-slate-100">{step}</span>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-sm leading-6 text-slate-500">{description}</p>
    </div>
  )
}

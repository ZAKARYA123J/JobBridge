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

export function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState('')
  const [cityId, setCityId] = useState('')
  const { data: catalog } = useCatalog()
  const jobsQuery = useOffers({ per_page: 6, type: 'JOB', sort: 'latest' })
  const trainingsQuery = useOffers({ per_page: 3, type: 'TRAINING', sort: 'latest' })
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
      <section className="relative overflow-hidden bg-slate-950">
        <img
          src={heroBackground}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-slate-950/70" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/20 to-slate-950/80" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(59,102,255,0.35),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.2),transparent_50%)]" />
        <div className="container-page relative py-20 sm:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-brand-100 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              {t('home.heroBadge')}
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
              {t('home.heroTitlePrefix')} <span className="text-brand-300">{t('home.heroTitleHighlight')}</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
              {t('home.heroSubtitle')}
            </p>

            <form onSubmit={handleSearch} className="mx-auto mt-8 max-w-2xl">
              <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-brand-950/40 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    placeholder={t('home.searchPlaceholder')}
                    aria-label={t('home.searchAria')}
                    className="w-full rounded-xl border-0 bg-transparent py-3 pl-11 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
                  />
                </div>
                <div className="relative sm:w-48">
                  <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    value={cityId}
                    onChange={(event) => setCityId(event.target.value)}
                    aria-label={t('home.cityAria')}
                    className="w-full appearance-none rounded-xl border-0 bg-transparent py-3 pl-10 pr-8 text-sm text-slate-700 outline-none"
                  >
                    <option value="">{t('home.allCities')}</option>
                    {catalog?.cities?.map((city) => (
                      <option key={city.id} value={city.id}>
                        {city.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
                >
                  {t('home.searchButton')}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
              <span>{t('home.popular')}</span>
              {popularTerms.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => navigate(`/jobs?q=${encodeURIComponent(term)}`)}
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-medium text-slate-200 transition hover:border-white/30 hover:bg-white/10"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          <dl className="mx-auto mt-14 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            <HeroStat icon={Briefcase} value={jobsQuery.data?.meta?.total ?? '—'} label={t('home.statLiveJobs')} />
            <HeroStat icon={GraduationCap} value={trainingsQuery.data?.meta?.total ?? '—'} label={t('home.statTrainings')} />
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
            eyebrow={t('home.trainingEyebrow')}
            title={t('home.trainingTitle')}
            description={t('home.trainingDesc')}
            action={{ to: '/trainings', label: t('home.exploreTrainings') }}
          />
          {trainingsQuery.isLoading ? (
            <Spinner />
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {trainingsQuery.data?.data?.map((offer) => (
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
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center backdrop-blur">
      <Icon className="mx-auto h-4 w-4 text-brand-300" />
      <dd className="mt-1 text-xl font-bold text-white">{value}</dd>
      <dt className="text-[11px] uppercase tracking-wide text-slate-400">{label}</dt>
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

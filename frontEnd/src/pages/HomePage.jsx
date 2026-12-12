import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Briefcase, Building2, GraduationCap, MapPin, Search } from 'lucide-react'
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
    <div className="bg-slate-50">
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-slate-900">
        <img
          src={heroBackground}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-10 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/40" />

        <div className="container-page py-16 sm:py-24 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-brand-200">{t('home.heroBadge')}</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
              {t('home.heroTitlePrefix')} {t('home.heroTitleHighlight')}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
              {t('home.heroSubtitle')}
            </p>

            <form onSubmit={handleSearch} role="search" className="mt-8">
              <div className="flex flex-col gap-2 rounded-xl bg-white p-2 shadow-lg sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    placeholder={t('home.searchPlaceholder')}
                    aria-label={t('home.searchAria')}
                    className="w-full rounded-lg border-0 bg-transparent py-3 pl-11 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  />
                </div>
                <div className="relative sm:w-52 sm:border-l sm:border-slate-200">
                  <MapPin
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <select
                    value={cityId}
                    onChange={(event) => setCityId(event.target.value)}
                    aria-label={t('home.cityAria')}
                    className="w-full appearance-none rounded-lg border-0 bg-transparent py-3 pl-10 pr-8 text-sm text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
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
                  className="inline-flex items-center justify-center rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2"
                >
                  {t('home.searchButton')}
                </button>
              </div>
            </form>

            {popularTerms.length > 0 ? (
              <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-slate-300">
                <span>{t('home.popular')}</span>
                {popularTerms.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => navigate(`/jobs?q=${encodeURIComponent(term)}`)}
                    className="rounded-md border border-white/20 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    {term}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Key figures (live data only) */}
      <section aria-label="Platform figures" className="border-b border-slate-200 bg-white">
        <dl className="container-page grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Stat icon={Briefcase} value={jobsQuery.data?.meta?.total} label={t('home.statLiveJobs')} />
          <Stat icon={GraduationCap} value={trainingsQuery.data?.meta?.total} label={t('home.statTrainings')} />
          <Stat icon={Building2} value={catalog?.organizations?.length} label={t('home.statCompanies')} />
        </dl>
      </section>

      {/* Latest jobs */}
      <section aria-labelledby="jobs-heading" className="container-page py-16">
        <SectionHeading
          id="jobs-heading"
          title={t('home.featuredJobs')}
          description={t('home.featuredJobsDesc')}
          action={{ to: '/jobs', label: t('home.browseAllJobs') }}
        />
        {jobsQuery.isLoading ? (
          <div className="mt-10 flex justify-center">
            <Spinner />
          </div>
        ) : jobsQuery.isError ? (
          <p role="alert" className="mt-8 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {t('home.jobsError')}
          </p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {jobsQuery.data?.data?.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        )}
      </section>

      {/* Trainings */}
      <section aria-labelledby="trainings-heading" className="border-y border-slate-200 bg-white py-16">
        <div className="container-page">
          <SectionHeading
            id="trainings-heading"
            title={t('home.trainingTitle')}
            description={t('home.trainingDesc')}
            action={{ to: '/trainings', label: t('home.exploreTrainings') }}
          />
          {trainingsQuery.isLoading ? (
            <div className="mt-10 flex justify-center">
              <Spinner />
            </div>
          ) : (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {trainingsQuery.data?.data?.map((offer) => (
                <OfferCard key={offer.id} offer={offer} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Sectors */}
      <section aria-labelledby="sectors-heading" className="container-page py-16">
        <SectionHeading id="sectors-heading" title={t('home.sectorTitle')} description={t('home.sectorDesc')} />
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {catalog?.sectors?.slice(0, 12).map((sector) => (
            <li key={sector.id}>
              <Link
                to={`/jobs?sector_id=${sector.id}`}
                className="group flex h-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3.5 transition hover:border-brand-300 hover:bg-brand-50/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <Briefcase aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-brand-600" />
                <span className="text-sm font-medium text-slate-700 group-hover:text-brand-700">{sector.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section aria-label="How it works" className="border-y border-slate-200 bg-white py-16">
        <ol className="container-page grid gap-10 md:grid-cols-3 md:gap-8">
          <Step step="1" title={t('home.stepDiscover')} description={t('home.stepDiscoverDesc')} />
          <Step step="2" title={t('home.stepShortlist')} description={t('home.stepShortlistDesc')} />
          <Step step="3" title={t('home.stepHired')} description={t('home.stepHiredDesc')} />
        </ol>
      </section>

      {/* Recruiter CTA */}
      <section className="container-page py-16">
        <div className="flex flex-col gap-6 rounded-2xl bg-slate-900 px-6 py-10 sm:px-12 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight text-white">{t('home.ctaTitle')}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">{t('home.ctaDesc')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/register?role=RECRUITER"
              className="inline-flex items-center justify-center rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            >
              {t('home.startHiring')}
            </Link>
            <Link
              to="/jobs"
              className="inline-flex items-center justify-center rounded-lg border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {t('home.browseOffers')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

function Stat({ icon: Icon, value, label }) {
  return (
    <div className="flex items-center gap-4 px-2 py-6 sm:justify-center sm:px-6">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <div>
        <dd className="text-2xl font-bold leading-none tracking-tight text-slate-900">{value ?? '—'}</dd>
        <dt className="mt-1 text-sm text-slate-500">{label}</dt>
      </div>
    </div>
  )
}

function SectionHeading({ id, title, description, action }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <h2 id={id} className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h2>
        {description ? <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p> : null}
      </div>
      {action ? (
        <Link
          to={action.to}
          className="inline-flex shrink-0 items-center gap-1.5 rounded text-sm font-semibold text-brand-700 transition hover:text-brand-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {action.label}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      ) : null}
    </div>
  )
}

function Step({ step, title, description }) {
  return (
    <li className="flex gap-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
        {step}
      </span>
      <div>
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p>
      </div>
    </li>
  )
}
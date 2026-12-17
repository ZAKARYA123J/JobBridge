import { useEffect, useState } from 'react'
import { Filter, RotateCcw, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { countActiveFilters } from '../../lib/filters'
import { cn } from '../../lib/format'
import { localizeOptions } from '../../lib/enums'

export function OfferFilters({ catalog, filters, setFilters, toggleSkill, resetFilters, isInternship = false }) {
  const { t } = useTranslation()
  const [search, setSearch] = useState(filters.q || '')
  const [syncedQuery, setSyncedQuery] = useState(filters.q || '')

  if ((filters.q || '') !== syncedQuery) {
    setSyncedQuery(filters.q || '')
    setSearch(filters.q || '')
  }

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (search !== (filters.q || '')) setFilters({ q: search })
    }, 350)
    return () => clearTimeout(timeout)
  }, [search, filters.q, setFilters])

  const activeCount = countActiveFilters(filters)
  const showInternshipFields = isInternship || filters.type === 'INTERNSHIP'

  return (
    <aside className="card h-fit p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Filter className="h-4 w-4 text-brand-600" />
          {t('offerFilters.filters')}
          {activeCount > 0 ? (
            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-700">
              {activeCount}
            </span>
          ) : null}
        </h2>
        {activeCount > 0 ? (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-rose-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('offerFilters.reset')}
          </button>
        ) : null}
      </div>

      <div className="mt-5 space-y-5">
        <div>
          <label htmlFor="filter-search" className="field-label">
            {t('offerFilters.keyword')}
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="filter-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('offerFilters.keywordPlaceholder')}
              className="field-input pl-9"
            />
          </div>
        </div>

        <div>
          <span className="field-label">{t('offerFilters.offerType')}</span>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {[
              { value: '', labelKey: 'offerFilters.all' },
              { value: 'JOB', labelKey: 'offerFilters.jobs' },
              { value: 'INTERNSHIP', labelKey: 'offerFilters.internships' },
            ].map((option) => (
              <button
                key={option.labelKey}
                type="button"
                aria-pressed={(filters.type || '') === option.value}
                onClick={() => setFilters({ type: option.value })}
                className={cn(
                  'rounded-lg px-2 py-1.5 text-xs font-semibold transition',
                  (filters.type || '') === option.value
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700',
                )}
              >
                {t(option.labelKey)}
              </button>
            ))}
          </div>
        </div>

        {showInternshipFields ? (
          <>
            <SelectField
              id="filter-internship-category"
              label={t('offerFilters.internshipCategory')}
              value={filters.internship_category}
              onChange={(value) => setFilters({ internship_category: value })}
              options={localizeOptions(t, 'internshipCategory', catalog?.internship_categories)}
              placeholder={t('offerFilters.anyCategory')}
            />

            <SelectField
              id="filter-education-level"
              label={t('offerFilters.educationLevel')}
              value={filters.education_level}
              onChange={(value) => setFilters({ education_level: value })}
              options={localizeOptions(t, 'educationLevel', catalog?.education_levels)}
              placeholder={t('offerFilters.anyEducation')}
            />

            <div>
              <span className="field-label">{t('offerFilters.duration')}</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={filters.duration_min}
                  onChange={(event) => setFilters({ duration_min: event.target.value })}
                  placeholder={t('offerFilters.durationMin')}
                  aria-label={t('offerFilters.durationMin')}
                  className="field-input"
                />
                <span className="text-slate-400">–</span>
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={filters.duration_max}
                  onChange={(event) => setFilters({ duration_max: event.target.value })}
                  placeholder={t('offerFilters.durationMax')}
                  aria-label={t('offerFilters.durationMax')}
                  className="field-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="filter-start-date" className="field-label">
                {t('offerFilters.startDateFrom')}
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={filters.start_date_from}
                onChange={(event) => setFilters({ start_date_from: event.target.value })}
                className="field-input"
              />
            </div>

            <SelectField
              id="filter-paid"
              label={t('offerFilters.paid')}
              value={filters.is_paid === '' ? '' : filters.is_paid ? '1' : '0'}
              onChange={(value) => setFilters({ is_paid: value === '' ? '' : value === '1' })}
              options={[
                { value: '1', label: t('offerFilters.paidOnly') },
                { value: '0', label: t('offerFilters.unpaidOnly') },
              ]}
              placeholder={t('offerFilters.anyPay')}
            />
          </>
        ) : null}

        <SelectField
          id="filter-city"
          label={t('offerFilters.city')}
          value={filters.city_id}
          onChange={(value) => setFilters({ city_id: value })}
          options={catalog?.cities?.map((city) => ({ value: city.id, label: city.name }))}
          placeholder={t('offerFilters.allCities')}
        />

        <div>
          <label htmlFor="filter-region" className="field-label">
            {t('offerFilters.region')}
          </label>
          <input
            id="filter-region"
            type="text"
            value={filters.region}
            onChange={(event) => setFilters({ region: event.target.value })}
            placeholder={t('offerFilters.regionPlaceholder')}
            className="field-input"
          />
        </div>

        <SelectField
          id="filter-sector"
          label={t('offerFilters.sector')}
          value={filters.sector_id}
          onChange={(value) => setFilters({ sector_id: value })}
          options={catalog?.sectors?.map((sector) => ({ value: sector.id, label: sector.name }))}
          placeholder={t('offerFilters.allSectors')}
        />

        <SelectField
          id="filter-contract"
          label={t('offerFilters.contract')}
          value={filters.contract_type}
          onChange={(value) => setFilters({ contract_type: value })}
          options={localizeOptions(t, 'contractType', catalog?.contract_types)}
          placeholder={t('offerFilters.anyContract')}
        />

        <SelectField
          id="filter-work-mode"
          label={t('offerFilters.workMode')}
          value={filters.work_mode}
          onChange={(value) => setFilters({ work_mode: value })}
          options={localizeOptions(t, 'workMode', catalog?.work_modes)}
          placeholder={t('offerFilters.anywhere')}
        />

        <SelectField
          id="filter-experience"
          label={t('offerFilters.experience')}
          value={filters.experience}
          onChange={(value) => setFilters({ experience: value })}
          options={localizeOptions(t, 'experienceLevel', catalog?.experience_levels)}
          placeholder={t('offerFilters.anyLevel')}
        />

        <div>
          <label htmlFor="filter-salary" className="field-label">
            {t('offerFilters.minimumSalary')}{' '}
            <span className="font-normal text-slate-400">{t('offerFilters.salaryUnit')}</span>
          </label>
          <input
            id="filter-salary"
            type="number"
            min="0"
            step="500"
            value={filters.min_salary}
            onChange={(event) => setFilters({ min_salary: event.target.value })}
            placeholder={t('offerFilters.salaryPlaceholder')}
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="filter-deadline" className="field-label">
            {t('offerFilters.deadlineBefore')}
          </label>
          <input
            id="filter-deadline"
            type="date"
            value={filters.expires_before}
            onChange={(event) => setFilters({ expires_before: event.target.value })}
            className="field-input"
          />
        </div>

        {catalog?.skills?.length ? (
          <div>
            <span className="field-label">{t('offerFilters.skills')}</span>
            <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {catalog.skills.map((skill) => {
                const active = filters.skills.includes(skill.id)
                return (
                  <button
                    key={skill.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSkill(skill.id)}
                    className={cn(
                      'rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                      active
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700',
                    )}
                  >
                    {skill.name}
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  )
}

function SelectField({ id, label, value, onChange, options = [], placeholder }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="field-select"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

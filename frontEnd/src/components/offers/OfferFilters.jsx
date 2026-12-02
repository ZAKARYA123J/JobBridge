import { useEffect, useState } from 'react'
import { Filter, RotateCcw, Search } from 'lucide-react'
import { countActiveFilters } from '../../lib/filters'
import { cn } from '../../lib/format'

export function OfferFilters({ catalog, filters, setFilters, toggleSkill, resetFilters }) {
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

  return (
    <aside className="card h-fit p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Filter className="h-4 w-4 text-brand-600" />
          Filters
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
            Reset
          </button>
        ) : null}
      </div>

      <div className="mt-5 space-y-5">
        <div>
          <label htmlFor="filter-search" className="field-label">
            Keyword
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="filter-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Title, company…"
              className="field-input pl-9"
            />
          </div>
        </div>

        <div>
          <span className="field-label">Offer type</span>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {[
              { value: '', label: 'All' },
              { value: 'JOB', label: 'Jobs' },
              { value: 'TRAINING', label: 'Training' },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                onClick={() => setFilters({ type: option.value })}
                className={cn(
                  'rounded-lg px-2 py-1.5 text-xs font-semibold transition',
                  (filters.type || '') === option.value
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <SelectField
          id="filter-city"
          label="City"
          value={filters.city_id}
          onChange={(value) => setFilters({ city_id: value })}
          options={catalog?.cities?.map((city) => ({ value: city.id, label: city.name }))}
          placeholder="All cities"
        />

        <SelectField
          id="filter-sector"
          label="Sector"
          value={filters.sector_id}
          onChange={(value) => setFilters({ sector_id: value })}
          options={catalog?.sectors?.map((sector) => ({ value: sector.id, label: sector.name }))}
          placeholder="All sectors"
        />

        <SelectField
          id="filter-contract"
          label="Contract"
          value={filters.contract_type}
          onChange={(value) => setFilters({ contract_type: value })}
          options={catalog?.contract_types?.map((option) => ({ value: option.value, label: option.label }))}
          placeholder="Any contract"
        />

        <SelectField
          id="filter-work-mode"
          label="Work mode"
          value={filters.work_mode}
          onChange={(value) => setFilters({ work_mode: value })}
          options={catalog?.work_modes?.map((option) => ({ value: option.value, label: option.label }))}
          placeholder="Anywhere"
        />

        <SelectField
          id="filter-experience"
          label="Experience"
          value={filters.experience}
          onChange={(value) => setFilters({ experience: value })}
          options={catalog?.experience_levels?.map((option) => ({ value: option.value, label: option.label }))}
          placeholder="Any level"
        />

        <div>
          <label htmlFor="filter-salary" className="field-label">
            Minimum salary <span className="font-normal text-slate-400">(MAD / month)</span>
          </label>
          <input
            id="filter-salary"
            type="number"
            min="0"
            step="500"
            value={filters.min_salary}
            onChange={(event) => setFilters({ min_salary: event.target.value })}
            placeholder="e.g. 8000"
            className="field-input"
          />
        </div>

        {catalog?.skills?.length ? (
          <div>
            <span className="field-label">Skills</span>
            <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {catalog.skills.map((skill) => {
                const active = filters.skills.includes(skill.id)
                return (
                  <button
                    key={skill.id}
                    type="button"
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

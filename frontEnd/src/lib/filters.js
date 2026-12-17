export function countActiveFilters(filters) {
  let count = 0
  if (filters.q) count += 1
  if (filters.type) count += 1
  if (filters.city_id) count += 1
  if (filters.sector_id) count += 1
  if (filters.organization_id) count += 1
  if (filters.region) count += 1
  if (filters.contract_type) count += 1
  if (filters.work_mode) count += 1
  if (filters.experience) count += 1
  if (filters.min_salary) count += 1
  if (filters.internship_category) count += 1
  if (filters.education_level) count += 1
  if (filters.duration_min) count += 1
  if (filters.duration_max) count += 1
  if (filters.start_date_from) count += 1
  if (filters.is_paid !== '' && filters.is_paid !== undefined && filters.is_paid !== null) count += 1
  if (filters.expires_before) count += 1
  count += filters.skills?.length || 0
  return count
}

export function searchFiltersFromState(filters) {
  const keys = [
    'q',
    'type',
    'city_id',
    'sector_id',
    'organization_id',
    'region',
    'contract_type',
    'work_mode',
    'experience',
    'skills',
    'min_salary',
    'internship_category',
    'education_level',
    'duration_min',
    'duration_max',
    'start_date_from',
    'is_paid',
    'expires_before',
    'sort',
  ]
  const result = {}
  keys.forEach((key) => {
    const value = filters[key]
    if (value !== '' && value !== null && value !== undefined && !(Array.isArray(value) && value.length === 0)) {
      result[key] = value
    }
  })
  return result
}

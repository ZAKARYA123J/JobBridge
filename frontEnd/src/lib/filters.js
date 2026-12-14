export function countActiveFilters(filters) {
  let count = 0
  if (filters.q) count += 1
  if (filters.type) count += 1
  if (filters.city_id) count += 1
  if (filters.sector_id) count += 1
  if (filters.organization_id) count += 1
  if (filters.contract_type) count += 1
  if (filters.work_mode) count += 1
  if (filters.experience) count += 1
  if (filters.min_salary) count += 1
  count += filters.skills?.length || 0
  return count
}

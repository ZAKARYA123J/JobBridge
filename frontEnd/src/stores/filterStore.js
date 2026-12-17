import { create } from 'zustand'

export const defaultFilters = {
  q: '',
  type: '',
  city_id: '',
  sector_id: '',
  organization_id: '',
  region: '',
  contract_type: '',
  work_mode: '',
  experience: '',
  skills: [],
  min_salary: '',
  internship_category: '',
  education_level: '',
  duration_min: '',
  duration_max: '',
  start_date_from: '',
  is_paid: '',
  expires_before: '',
  sort: 'latest',
  page: 1,
}

export const useFilterStore = create((set) => ({
  filters: { ...defaultFilters },

  setFilters: (partial) =>
    set((state) => {
      const resetsPage = !Object.prototype.hasOwnProperty.call(partial, 'page')
      return {
        filters: {
          ...state.filters,
          ...partial,
          ...(resetsPage ? { page: 1 } : {}),
        },
      }
    }),

  toggleSkill: (skillId) =>
    set((state) => {
      const skills = state.filters.skills.includes(skillId)
        ? state.filters.skills.filter((id) => id !== skillId)
        : [...state.filters.skills, skillId]
      return { filters: { ...state.filters, skills, page: 1 } }
    }),

  resetFilters: () => set({ filters: { ...defaultFilters } }),
}))

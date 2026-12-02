import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'

export function buildOfferParams(filters = {}) {
  const params = {
    per_page: filters.per_page ?? 12,
    page: filters.page ?? 1,
    sort: filters.sort || 'latest',
  }

  if (filters.q) params.q = filters.q
  if (filters.type) params.type = filters.type
  if (filters.city_id) params.city_id = filters.city_id
  if (filters.sector_id) params.sector_id = filters.sector_id
  if (filters.organization_id) params.organization_id = filters.organization_id
  if (filters.contract_type) params.contract_type = filters.contract_type
  if (filters.work_mode) params.work_mode = filters.work_mode
  if (filters.experience) params.experience = filters.experience
  if (filters.min_salary) params.min_salary = filters.min_salary
  if (filters.status) params.status = filters.status
  if (filters.mine) params.mine = 1
  if (filters.skills?.length) params.skills = filters.skills

  return params
}

export function useOffers(filters = {}) {
  return useQuery({
    queryKey: [...queryKeys.jobs, filters],
    queryFn: async () => (await api.get('/offers', { params: buildOfferParams(filters) })).data,
    placeholderData: (previous) => previous,
  })
}

export function useOffer(id) {
  return useQuery({
    queryKey: queryKeys.job(id),
    queryFn: async () => (await api.get(`/offers/${id}`)).data.data,
    enabled: Boolean(id),
  })
}

export function useSavedOffers(page = 1) {
  return useQuery({
    queryKey: [...queryKeys.savedJobs, page],
    queryFn: async () => (await api.get('/saved-offers', { params: { page } })).data,
  })
}

export function useToggleSavedOffer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ offerId, saved }) => {
      if (saved) {
        await api.delete(`/saved-offers/${offerId}`)
      } else {
        await api.post(`/saved-offers/${offerId}`)
      }
      return { offerId, saved: !saved }
    },
    onSuccess: ({ offerId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.savedJobs })
      queryClient.invalidateQueries({ queryKey: queryKeys.job(offerId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useCreateOffer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload) => (await api.post('/offers', payload)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useUpdateOffer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...payload }) => (await api.put(`/offers/${id}`, payload)).data.data,
    onSuccess: (offer) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
      queryClient.invalidateQueries({ queryKey: queryKeys.job(offer.id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useUpdateOfferStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, status }) =>
      (await api.post(`/offers/${id}/status`, { status })).data.data,
    onSuccess: (offer) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
      queryClient.invalidateQueries({ queryKey: queryKeys.job(offer.id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useDeleteOffer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id) => {
      await api.delete(`/offers/${id}`)
      return id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'

export function useInterviews(filters = {}, options = {}) {
  return useQuery({
    queryKey: [...queryKeys.interviews, filters],
    queryFn: async () => {
      const params = {}
      if (filters.status) params.status = filters.status
      if (filters.upcoming) params.upcoming = 1
      if (filters.per_page) params.per_page = filters.per_page
      return (await api.get('/interviews', { params })).data
    },
    ...options,
  })
}

export function useInterview(id) {
  return useQuery({
    queryKey: [...queryKeys.interviews, 'detail', id],
    queryFn: async () => (await api.get(`/interviews/${id}`)).data.data,
    enabled: Boolean(id),
  })
}

export async function requestVideoToken(interviewId) {
  return (await api.post(`/interviews/${interviewId}/video-token`)).data.data
}

export function useScheduleInterview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ applicationId, ...payload }) =>
      (await api.post(`/applications/${applicationId}/interviews`, payload)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.interviews })
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useUpdateInterview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }) => (await api.put(`/interviews/${id}`, payload)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.interviews })
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useCancelInterview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id) => (await api.post(`/interviews/${id}/cancel`)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.interviews })
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useRespondInterview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status, message }) =>
      (await api.post(`/interviews/${id}/respond`, { status, message })).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.interviews })
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

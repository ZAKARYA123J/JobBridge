import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'

export function useSavedSearches(enabled = true) {
  return useQuery({
    queryKey: queryKeys.savedSearches,
    queryFn: async () => (await api.get('/saved-searches')).data.data,
    enabled,
  })
}

export function useCreateSavedSearch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload) => (await api.post('/saved-searches', payload)).data.data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.savedSearches }),
  })
}

export function useUpdateSavedSearch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }) => (await api.put(`/saved-searches/${id}`, payload)).data.data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.savedSearches }),
  })
}

export function useDeleteSavedSearch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id) => {
      await api.delete(`/saved-searches/${id}`)
      return id
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.savedSearches }),
  })
}

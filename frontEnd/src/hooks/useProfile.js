import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'
import { useAuthStore } from '../stores/authStore'

export function useProfile({ enabled = true } = {}) {
  const user = useAuthStore((state) => state.user)

  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: async () => (await api.get('/profile')).data.data,
    enabled: Boolean(user) && enabled,
    staleTime: 1000 * 60 * 5,
    initialData: user ?? undefined,
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: async (payload) => (await api.put('/profile', payload)).data.data,
    onSuccess: (profile) => {
      setUser(profile)
      queryClient.setQueryData(queryKeys.profile, profile)
      queryClient.invalidateQueries({ queryKey: queryKeys.profile })
    },
  })
}

export function useUpdatePassword() {
  return useMutation({
    mutationFn: async (payload) => api.put('/profile/password', payload),
  })
}

export function useDeleteAccount() {
  const queryClient = useQueryClient()
  const clearSession = useAuthStore((state) => state.clearSession)

  return useMutation({
    mutationFn: async (payload) => api.delete('/profile', { data: payload }),
    onSuccess: () => {
      clearSession()
      queryClient.clear()
    },
  })
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'
import { useAuthStore } from '../stores/authStore'

export function useAdminUsers({ search = '', role = '', page = 1, perPage = 15 } = {}, options = {}) {
  return useQuery({
    queryKey: [...queryKeys.adminUsers, { search, role, page, perPage }],
    queryFn: async () => {
      const params = { page, per_page: perPage }
      if (search.trim()) params.search = search.trim()
      if (role) params.role = role
      return (await api.get('/admin/users', { params })).data
    },
    placeholderData: (previousData) => previousData,
    ...options,
  })
}

export function useAdminDashboard(options = {}) {
  return useQuery({
    queryKey: queryKeys.adminStats,
    queryFn: async () => (await api.get('/admin/dashboard')).data.data,
    ...options,
  })
}

export function useCreateAdminUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload) => (await api.post('/admin/users', payload)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.adminUsers })
      queryClient.invalidateQueries({ queryKey: queryKeys.adminStats })
    },
  })
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient()
  const currentUser = useAuthStore((state) => state.user)
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: async ({ id, payload }) => (await api.put(`/admin/users/${id}`, payload)).data.data,
    onSuccess: (updatedUser) => {
      if (currentUser?.id === updatedUser.id) {
        setUser(updatedUser)
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.adminUsers })
      queryClient.invalidateQueries({ queryKey: queryKeys.adminStats })
    },
  })
}

export function useDeleteAdminUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id) => {
      await api.delete(`/admin/users/${id}`)
      return id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.adminUsers })
      queryClient.invalidateQueries({ queryKey: queryKeys.adminStats })
    },
  })
}

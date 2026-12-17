import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'

export function useOrganizations(search = '') {
  return useQuery({
    queryKey: [...queryKeys.categories, 'organizations', search],
    queryFn: async () =>
      (await api.get('/organizations', { params: search ? { q: search } : {} })).data.data,
    staleTime: 1000 * 60 * 10,
  })
}

export function useOrganization(id) {
  return useQuery({
    queryKey: queryKeys.organization(id),
    queryFn: async () => (await api.get(`/organizations/${id}`)).data.data,
    enabled: Boolean(id),
  })
}

export function useUpdateOrganization() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...payload }) => {
      const formData = new FormData()
      Object.entries(payload).forEach(([key, value]) => {
        if (value === null || value === undefined) return
        if (key === 'logo') {
          if (value) formData.append('logo', value)
          return
        }
        if (typeof value === 'boolean') {
          formData.append(key, value ? '1' : '0')
        } else {
          formData.append(key, value)
        }
      })
      return (await api.post(`/organizations/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })).data.data
    },
    onSuccess: (organization) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organization(organization.id) })
      queryClient.invalidateQueries({ queryKey: [...queryKeys.categories, 'organizations'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.categories })
      queryClient.invalidateQueries({ queryKey: queryKeys.profile })
    },
  })
}

export function useToggleFollowOrganization() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ organizationId, following }) => {
      if (following) {
        await api.delete(`/organizations/${organizationId}/follow`)
      } else {
        await api.post(`/organizations/${organizationId}/follow`)
      }
      return { organizationId, following: !following }
    },
    onSuccess: ({ organizationId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organization(organizationId) })
      queryClient.invalidateQueries({ queryKey: [...queryKeys.categories, 'organizations'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.categories })
    },
  })
}

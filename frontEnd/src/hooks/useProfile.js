import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'
import { useAuthStore } from '../stores/authStore'

function syncProfile(queryClient, setUser, profile) {
  setUser(profile)
  queryClient.setQueryData(queryKeys.profile, profile)
  queryClient.invalidateQueries({ queryKey: queryKeys.profile })
  queryClient.invalidateQueries({ queryKey: queryKeys.stats })
}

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
    onSuccess: (profile) => syncProfile(queryClient, setUser, profile),
  })
}

export function useCompleteProfile() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: async (payload) => (await api.post('/profile/complete', payload)).data.data,
    onSuccess: (profile) => syncProfile(queryClient, setUser, profile),
  })
}

export function useUploadProfileCv() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: async ({ cv, name }) => {
      const formData = new FormData()
      formData.append('cv', cv)
      if (name) formData.append('name', name)
      return (await api.post('/profile/cvs', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })).data.data
    },
    onSuccess: (profile) => syncProfile(queryClient, setUser, profile),
  })
}

export function useSetDefaultCv() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: async (id) => (await api.put(`/profile/cvs/${id}/default`)).data.data,
    onSuccess: (profile) => syncProfile(queryClient, setUser, profile),
  })
}

export function useDeleteCandidateCv() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: async (id) => (await api.delete(`/profile/cvs/${id}`)).data.data,
    onSuccess: (profile) => syncProfile(queryClient, setUser, profile),
  })
}

export function useDeleteProfileCv() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: async () => (await api.delete('/profile/cv')).data.data,
    onSuccess: (profile) => syncProfile(queryClient, setUser, profile),
  })
}

export function useUploadAvatar() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: async (avatar) => {
      const formData = new FormData()
      formData.append('avatar', avatar)
      return (await api.post('/profile/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })).data.data
    },
    onSuccess: (profile) => syncProfile(queryClient, setUser, profile),
  })
}

export function useDeleteAvatar() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: async () => (await api.delete('/profile/avatar')).data.data,
    onSuccess: (profile) => syncProfile(queryClient, setUser, profile),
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

export async function downloadProfileCv() {
  const response = await api.get('/profile/cv', {
    responseType: 'blob',
  })

  const url = window.URL.createObjectURL(new Blob([response.data]))
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', 'profile-cv.pdf')
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'

export function useApplications(filters = {}, options = {}) {
  return useQuery({
    queryKey: [...queryKeys.applications, filters],
    queryFn: async () => {
      const params = {}
      if (filters.offer_id) params.offer_id = filters.offer_id
      if (filters.status) params.status = filters.status
      if (filters.mine) params.mine = 1
      if (filters.per_page) params.per_page = filters.per_page
      if (filters.page) params.page = filters.page
      return (await api.get('/applications', { params })).data
    },
    ...options,
  })
}

export function useApplyToOffer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ offerId, coverLetter, cv, useProfileCv }) => {
      const formData = new FormData()
      if (coverLetter) formData.append('cover_letter', coverLetter)
      if (useProfileCv) {
        formData.append('use_profile_cv', '1')
      } else if (cv) {
        formData.append('cv', cv)
      }

      const { data } = await api.post(`/applications/${offerId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data.data
    },
    onSuccess: (application) => {
      const offerId = application.offer_id ?? application.offer?.id
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      if (offerId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.job(offerId) })
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useUpdateApplicationStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, status }) =>
      (await api.put(`/applications/${id}`, { status })).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useWithdrawApplication() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id) => {
      await api.delete(`/applications/${id}`)
      return id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export async function downloadApplicationCv(application) {
  const response = await api.get(`/applications/${application.id}/cv`, {
    responseType: 'blob',
  })

  const url = window.URL.createObjectURL(new Blob([response.data]))
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `cv-application-${application.id}.pdf`)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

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
      if (filters.q) params.q = filters.q
      if (filters.institution) params.institution = filters.institution
      if (filters.degree) params.degree = filters.degree
      if (filters.skill) params.skill = filters.skill
      if (filters.min_rating) params.min_rating = filters.min_rating
      return (await api.get('/applications', { params })).data
    },
    ...options,
  })
}

export function useApplication(id) {
  return useQuery({
    queryKey: [...queryKeys.applications, 'detail', id],
    queryFn: async () => (await api.get(`/applications/${id}`)).data.data,
    enabled: Boolean(id),
  })
}

export function useApplyToOffer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ offerId, coverLetter, video, cvId, cvFile, answers, onUploadProgress }) => {
      const formData = new FormData()
      if (coverLetter) formData.append('cover_letter', coverLetter)
      if (video) formData.append('video', video)
      if (cvId) formData.append('cv_id', cvId)
      if (cvFile) formData.append('cv', cvFile)
      if (answers?.length) {
        answers.forEach((answer) => formData.append('answers[]', answer || ''))
      }

      const { data } = await api.post(`/applications/${offerId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress,
      })
      return data.data
    },
    onSuccess: (application) => {
      const offerId = application.offer_id ?? application.offer?.id
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      queryClient.invalidateQueries({ queryKey: queryKeys.profile })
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
    mutationFn: async ({ id, status, rating, note }) => {
      const payload = {}
      if (status !== undefined) payload.status = status
      if (rating !== undefined) payload.rating = rating
      if (note) payload.note = note
      return (await api.put(`/applications/${id}`, payload)).data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
      queryClient.invalidateQueries({ queryKey: queryKeys.interviews })
    },
  })
}

export function useAddApplicationNote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, note }) => (await api.post(`/applications/${id}/notes`, { note })).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
    },
  })
}

export function useWithdrawApplication() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id) => (await api.post(`/applications/${id}/withdraw`)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.applications })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats })
    },
  })
}

export function useCompareApplications() {
  return useMutation({
    mutationFn: async (ids) =>
      (await api.get('/applications/compare', { params: { ids } })).data.data,
  })
}

export async function downloadApplicationCv(application) {
  const response = await api.get(`/applications/${application.id}/cv`, {
    responseType: 'blob',
  })

  const url = window.URL.createObjectURL(new Blob([response.data]))
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', application.cv_filename || `cv-application-${application.id}.pdf`)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export async function exportApplicationsCsv(filters = {}) {
  const params = {}
  if (filters.offer_id) params.offer_id = filters.offer_id
  if (filters.status) params.status = filters.status
  if (filters.q) params.q = filters.q
  if (filters.institution) params.institution = filters.institution
  if (filters.degree) params.degree = filters.degree
  if (filters.skill) params.skill = filters.skill
  if (filters.min_rating) params.min_rating = filters.min_rating

  const response = await api.get('/applications/export', { params, responseType: 'blob' })
  const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', 'applications.csv')
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

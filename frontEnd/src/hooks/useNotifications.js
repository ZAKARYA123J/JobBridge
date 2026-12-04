import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'

export function useNotifications({ page = 1, perPage = 20, enabled = true } = {}) {
  return useQuery({
    queryKey: [...queryKeys.notifications, page, perPage],
    queryFn: async () =>
      (await api.get('/notifications', { params: { page, per_page: perPage } })).data,
    enabled,
    refetchInterval: 60000,
  })
}

export function useUnreadNotificationCount(enabled = true) {
  return useQuery({
    queryKey: queryKeys.notificationUnread,
    queryFn: async () => (await api.get('/notifications/unread-count')).data,
    enabled,
    refetchInterval: 60000,
  })
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id) => (await api.post(`/notifications/${id}/read`)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications })
      queryClient.invalidateQueries({ queryKey: queryKeys.notificationUnread })
    },
  })
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => (await api.post('/notifications/read-all')).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications })
      queryClient.invalidateQueries({ queryKey: queryKeys.notificationUnread })
    },
  })
}

import { QueryClient } from '@tanstack/react-query'
import { getErrorMessage } from './api'

export const queryKeys = {
  auth: ['auth'],
  user: ['user'],
  profile: ['profile'],
  jobs: ['jobs'],
  job: (id) => ['jobs', id],
  myJobs: ['jobs', 'mine'],
  applications: ['applications'],
  interviews: ['interviews'],
  savedSearches: ['saved-searches'],
  organizations: ['organizations'],
  organization: (id) => ['organizations', id],
  myApplications: ['applications', 'mine'],
  savedJobs: ['saved-jobs'],
  categories: ['categories'],
  stats: ['stats'],
  notifications: ['notifications'],
  notificationUnread: ['notifications', 'unread'],
  conversations: ['conversations'],
  conversation: (id) => ['conversations', id, 'messages'],
  chatContacts: ['chat', 'contacts'],
  adminUsers: ['admin', 'users'],
  adminStats: ['admin', 'stats'],
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      gcTime: 1000 * 60 * 10,
      retry: (failureCount, error) => {
        if ([400, 401, 403, 404, 422].includes(error?.response?.status)) return false
        return failureCount < 2
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      onError: (error) => {
        // Global mutations surface errors; components can still override this.
        console.warn(getErrorMessage(error))
      },
    },
  },
})

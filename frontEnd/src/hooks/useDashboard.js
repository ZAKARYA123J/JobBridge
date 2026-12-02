import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.stats,
    queryFn: async () => (await api.get('/dashboard')).data,
  })
}

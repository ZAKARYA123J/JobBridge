import { useQuery } from '@tanstack/react-query'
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

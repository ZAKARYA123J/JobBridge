import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'

export function useCatalog() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: async () => (await api.get('/catalog')).data,
    staleTime: 1000 * 60 * 30,
  })
}

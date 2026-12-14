import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api, setAuthTokenGetter } from '../lib/api'
import { queryClient } from '../lib/queryClient'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,

      isAuthenticated: () => Boolean(get().token),

      setSession: (user, token) => set({ user, token }),

      setUser: (user) => set({ user }),

      clearSession: () => set({ user: null, token: null }),

      refreshUser: async () => {
        if (!get().token) return null
        try {
          const { data } = await api.get('/me')
          set({ user: data.data })
          return data.data
        } catch {
          return null
        }
      },

      login: async (credentials) => {
        const { data } = await api.post('/login', credentials)
        set({ user: data.data, token: data.token })
        queryClient.clear()
        return data.data
      },

      register: async (payload) => {
        const { data } = await api.post('/register', payload)
        set({ user: data.data, token: data.token })
        queryClient.clear()
        return data.data
      },

      logout: async () => {
        try {
          await api.post('/logout')
        } catch {
          // The token may already be expired; clearing local state is enough.
        }
        set({ user: null, token: null })
        queryClient.clear()
      },
    }),
    {
      name: 'jobbridge-auth',
      partialize: (state) => ({ user: state.user, token: state.token }),
    },
  ),
)

setAuthTokenGetter(() => useAuthStore.getState().token)

if (typeof window !== 'undefined') {
  window.addEventListener('auth:unauthorized', () => {
    const { token, clearSession } = useAuthStore.getState()
    if (token) {
      clearSession()
      queryClient.clear()
    }
  })
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { queryKeys } from '../lib/queryClient'

export function useConversations({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.conversations,
    queryFn: async () => (await api.get('/conversations')).data,
    enabled,
    refetchInterval: 60000,
  })
}

export function useConversationMessages(conversationId, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.conversation(conversationId),
    queryFn: async () =>
      (await api.get(`/conversations/${conversationId}/messages`)).data,
    enabled: Boolean(conversationId) && enabled,
  })
}

export function useChatContacts({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.chatContacts,
    queryFn: async () => (await api.get('/chat/contacts')).data,
    enabled,
    staleTime: 1000 * 60 * 5,
  })
}

export function useStartConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ participantId, offerId }) =>
      (
        await api.post('/conversations', {
          participant_id: participantId,
          offer_id: offerId ?? null,
        })
      ).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
    },
  })
}

export function useSendMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ conversationId, body }) =>
      (
        await api.post(`/conversations/${conversationId}/messages`, { body })
      ).data.data,
    onSuccess: (message) => {
      const conversationId = message.conversation_id

      queryClient.setQueryData(queryKeys.conversation(conversationId), (current) => {
        if (!current) return current
        const messages = current.data || []
        if (messages.some((item) => item.id === message.id)) return current
        return { ...current, data: [...messages, message] }
      })

      queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
      queryClient.invalidateQueries({ queryKey: queryKeys.conversation(conversationId) })
    },
  })
}

export function useMarkConversationRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (conversationId) =>
      (await api.post(`/conversations/${conversationId}/read`)).data.data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations })
    },
  })
}

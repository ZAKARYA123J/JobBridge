import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import i18n from '../i18n'
import { getEcho, disconnectEcho } from '../lib/echo'
import { queryKeys } from '../lib/queryClient'
import { useAuthStore } from '../stores/authStore'

export function useRealtime() {
  const token = useAuthStore((state) => state.token)
  const userId = useAuthStore((state) => state.user?.id)
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!token || !userId) {
      disconnectEcho()
      return undefined
    }

    const echo = getEcho(token)
    if (!echo) return undefined

    const channelName = `App.Models.User.${userId}`
    const channel = echo.private(channelName)

    channel.listen('.notification.created', (event) => {
      const notification = event?.notification

      queryClient.invalidateQueries({ queryKey: queryKeys.notifications })
      queryClient.invalidateQueries({ queryKey: queryKeys.notificationUnread })

      if (notification?.title) {
        toast(notification.title, {
          id: `notification-${notification.id}`,
          icon: '🔔',
        })
      }
    })

    channel.listen('.chat.message', (event) => {
      const message = event?.message
      const conversationId = event?.conversation_id

      if (conversationId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.conversation(conversationId) })
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations })

      if (message && message.sender?.id !== userId) {
        toast(`${message.sender?.name || i18n.t('messages.newMessage')}: ${message.body}`, {
          id: `chat-message-${message.id}`,
          icon: '💬',
        })
      }
    })

    return () => {
      echo.leave(channelName)
    }
  }, [token, userId, queryClient])

  useEffect(() => {
    if (!token) disconnectEcho()
  }, [token])
}

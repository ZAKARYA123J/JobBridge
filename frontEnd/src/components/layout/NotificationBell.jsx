import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '../../hooks/useNotifications'
import { useUiStore } from '../../stores/uiStore'
import { cn, timeAgo } from '../../lib/format'

export function NotificationBell() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const open = useUiStore((state) => state.notificationsOpen)
  const setOpen = useUiStore((state) => state.setNotificationsOpen)
  const wrapperRef = useRef(null)

  const unreadQuery = useUnreadNotificationCount()
  const notificationsQuery = useNotifications({ perPage: 8, enabled: open })
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()

  const unread = unreadQuery.data?.data?.count || 0
  const notifications = notificationsQuery.data?.data || []

  useEffect(() => {
    if (!open) return undefined

    const handler = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open, setOpen])

  function handleNotification(notification) {
    if (!notification.is_read) markRead.mutate(notification.id)
    setOpen(false)
    if (notification.url) navigate(notification.url)
  }

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        aria-label={t('notificationBell.aria')}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 ? (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">{t('notificationBell.notifications')}</p>
              <p className="text-xs text-slate-500">
                {unread > 0 ? t('notificationBell.unread', { count: unread }) : t('notificationBell.allCaughtUp')}
              </p>
            </div>
            {unread > 0 ? (
              <button
                type="button"
                onClick={() => markAllRead.mutate()}
                disabled={markAllRead.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-brand-600 transition hover:bg-brand-50 disabled:opacity-60"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {t('notificationBell.markAllRead')}
              </button>
            ) : null}
          </div>

          <div className="max-h-[26rem] overflow-y-auto">
            {notificationsQuery.isLoading ? (
              <p className="px-4 py-10 text-center text-sm text-slate-500">{t('notificationBell.loading')}</p>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Bell className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium text-slate-700">{t('notificationBell.emptyTitle')}</p>
                <p className="text-xs text-slate-500">
                  {t('notificationBell.emptyDesc')}
                </p>
              </div>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => handleNotification(notification)}
                  className={cn(
                    'flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition last:border-0 hover:bg-slate-50',
                    !notification.is_read && 'bg-brand-50/40',
                  )}
                >
                  <span
                    className={cn(
                      'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                      notification.is_read ? 'bg-slate-200' : 'bg-brand-500',
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-800">
                      {notification.title}
                    </span>
                    <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                      {notification.body}
                    </span>
                    <span className="mt-1 block text-[11px] font-medium text-slate-400">
                      {timeAgo(notification.created_at)}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false)
              navigate('/notifications')
            }}
            className="block w-full border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-center text-xs font-semibold text-brand-600 transition hover:bg-brand-50"
          >
            {t('notificationBell.viewAll')}
          </button>
        </div>
      ) : null}
    </div>
  )
}

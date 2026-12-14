import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '../components/ui/EmptyState'
import { Pagination } from '../components/ui/Pagination'
import { QueryErrorState } from '../components/ui/QueryErrorState'
import { PageLoader } from '../components/ui/Spinner'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '../hooks/useNotifications'
import { cn, timeAgo } from '../lib/format'

export function NotificationsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const notificationsQuery = useNotifications({ page })
  const unreadQuery = useUnreadNotificationCount()
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()

  const notifications = notificationsQuery.data?.data || []
  const meta = notificationsQuery.data?.meta
  const unread = unreadQuery.data?.data?.count || 0

  function handleNotification(notification) {
    if (!notification.is_read) markRead.mutate(notification.id)
    if (notification.url) navigate(notification.url)
  }

  return (
    <div className="container-page max-w-4xl py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600">{t('notifications.eyebrow')}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t('notifications.title')}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {unread > 0
              ? t('notifications.unread', { count: unread })
              : t('notifications.allCaughtUp')}
          </p>
        </div>
        {unread > 0 ? (
          <button
            type="button"
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <CheckCheck className="h-4 w-4" />
            {t('notifications.markAllRead')}
          </button>
        ) : null}
      </div>

      <div className="mt-6">
        {notificationsQuery.isLoading ? (
          <PageLoader />
        ) : notificationsQuery.isError ? (
          <QueryErrorState onRetry={() => notificationsQuery.refetch()} />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={t('notifications.emptyTitle')}
            description={t('notifications.emptyDesc')}
          />
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => handleNotification(notification)}
                className={cn(
                  'card flex w-full items-start gap-4 p-4 text-left transition hover:border-brand-200 hover:shadow-md',
                  !notification.is_read && 'border-brand-200 bg-brand-50/30',
                )}
              >
                <span
                  className={cn(
                    'mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    notification.is_read
                      ? 'bg-slate-100 text-slate-400'
                      : 'bg-brand-100 text-brand-600',
                  )}
                >
                  <Bell className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {notification.title}
                    </span>
                    {!notification.is_read ? (
                      <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        {t('notifications.new')}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-sm leading-6 text-slate-600">
                    {notification.body}
                  </span>
                  <span className="mt-1.5 block text-xs text-slate-400">
                    {timeAgo(notification.created_at)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}

        {meta ? <Pagination meta={meta} onPageChange={setPage} className="mt-8" /> : null}
      </div>
    </div>
  )
}

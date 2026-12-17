import { useEffect } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Bell,
  CalendarClock,
  Bookmark,
  Briefcase,
  Building2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  PlusCircle,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { Brand } from '../Brand'
import { useAuthStore } from '../../stores/authStore'
import { useUiStore } from '../../stores/uiStore'
import { useConversations } from '../../hooks/useChat'
import { useUnreadNotificationCount } from '../../hooks/useNotifications'
import { cn, initials } from '../../lib/format'

export function Sidebar() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const mobileOpen = useUiStore((state) => state.mobileSidebarOpen)
  const closeMobileSidebar = useUiStore((state) => state.closeMobileSidebar)

  useEffect(() => {
    closeMobileSidebar()
  }, [pathname, closeMobileSidebar])

  useEffect(() => {
    if (!mobileOpen) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [mobileOpen])

  return (
    <>
      <DesktopSidebar />
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label={t('nav.closeNavigation')}
            onClick={closeMobileSidebar}
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
          />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
              <Brand />
              <button
                type="button"
                onClick={closeMobileSidebar}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
                aria-label={t('nav.closeNavigation')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarContent collapsed={false} onNavigate={closeMobileSidebar} />
          </aside>
        </div>
      ) : null}
    </>
  )
}

function DesktopSidebar() {
  const { t } = useTranslation()
  const collapsed = useUiStore((state) => state.sidebarCollapsed)
  const toggleCollapsed = useUiStore((state) => state.toggleSidebarCollapsed)

  return (
    <aside
      className={cn(
        'sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 lg:flex lg:flex-col',
        collapsed ? 'w-20' : 'w-64',
      )}
    >
      <SidebarContent collapsed={collapsed} />
      <div className="border-t border-slate-100 p-3">
        <button
          type="button"
          onClick={toggleCollapsed}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700',
            collapsed && 'justify-center px-0',
          )}
          title={collapsed ? t('sidebar.expandSidebar') : t('sidebar.collapseSidebar')}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" />
              {t('sidebar.collapse')}
            </>
          )}
        </button>
      </div>
    </aside>
  )
}

function SidebarContent({ collapsed = false, onNavigate }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const setNotificationsOpen = useUiStore((state) => state.setNotificationsOpen)
  const notificationUnread = useUnreadNotificationCount(Boolean(user))
  const conversationsQuery = useConversations({ enabled: Boolean(user) })

  const notificationCount = notificationUnread.data?.data?.count || 0
  const chatUnread = (conversationsQuery.data?.data || []).reduce(
    (total, conversation) => total + (conversation.unread_count || 0),
    0,
  )

  const isAdmin = user?.role === 'ADMIN'
  const isRecruiter = user?.role === 'RECRUITER'
  const isCandidate = user?.role === 'CANDIDATE'

  const sections = [
    
  ]

  if (user && isAdmin) {
    sections.push({
      title: t('sidebar.adminSpace'),
      items: [
        { to: '/admin', label: t('sidebar.adminOverview'), icon: ShieldCheck, end: true },
        { to: '/admin/users', label: t('sidebar.adminUsers'), icon: Users },
      ],
    })
  }

  if (user && isCandidate) {
    sections.push({
      title: t('sidebar.mySpace'),
      items: [
        { to: '/dashboard', label: t('sidebar.dashboard'), icon: LayoutDashboard },
        { to: '/applications', label: t('sidebar.myApplications'), icon: Briefcase },
        { to: '/saved', label: t('sidebar.savedOffers'), icon: Bookmark },
        { to: '/interviews', label: t('sidebar.interviews'), icon: CalendarClock },
      ],
    })
  }

  if (user && isRecruiter) {
    sections.push({
      title: t('sidebar.recruiterSpace'),
      items: [
        { to: '/dashboard', label: t('sidebar.dashboard'), icon: LayoutDashboard },
        { to: '/recruiter/offers', label: t('sidebar.myOffers'), icon: Briefcase },
        // { to: '/recruiter/offers/new', label: t('sidebar.postOffer'), icon: PlusCircle },
        { to: '/recruiter/applications', label: t('sidebar.applications'), icon: UserRound },
        { to: '/interviews', label: t('sidebar.interviews'), icon: CalendarClock },
      ],
    })
  }

  // if (user) {
  //   sections.push({
  //     title: t('sidebar.inbox'),
  //     items: [
  //       {
  //         to: '/messages',
  //         label: t('nav.messages'),
  //         icon: MessageCircle,
  //         badge: chatUnread,
  //       },
  //       {
  //         to: '/notifications',
  //         label: t('nav.notifications'),
  //         icon: Bell,
  //         badge: notificationCount,
  //         onClick: () => {
  //           setNotificationsOpen(false)
  //           onNavigate?.()
  //         },
  //       },
  //     ],
  //   })

  //   sections.push({
  //     title: t('sidebar.account'),
  //     items: [{ to: '/profile', label: t('nav.profileSettings'), icon: UserRound }],
  //   })
  // }
sections.push({
  title: t('sidebar.discover'),
  items: [
    { to: '/jobs', label: t('nav.jobs'), icon: Briefcase },
    { to: '/internships', label: t('nav.internships'), icon: GraduationCap },
    { to: '/companies', label: t('nav.companies'), icon: Building2 },
  ],
})
  async function handleLogout() {
    await logout()
    onNavigate?.()
    navigate('/')
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-5">
      <div className="flex-1 space-y-6">
        {sections.map((section) => (
          <div key={section.title}>
            {!collapsed ? (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                {section.title}
              </p>
            ) : null}
            <nav className="space-y-1">
              {section.items.map((item) => (
                <SidebarItem
                  key={item.to || item.label}
                  {...item}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
              ))}
            </nav>
          </div>
        ))}

        {/* {user && isRecruiter && !collapsed ? (
          <Link
            to="/recruiter/offers/new"
            onClick={onNavigate}
            className="flex items-center gap-2.5 rounded-xl bg-gradient-to-br from-brand-600 to-brand-700 px-3.5 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-600/20 transition hover:from-brand-700 hover:to-brand-800"
          >
            <Plus className="h-4 w-4" />
            Post a new offer
          </Link>
        ) : null} */}
      </div>
{/* 
      <div className="mt-6 border-t border-slate-100 pt-4">
        {user ? (
          <div
            className={cn(
              'flex items-center gap-3 rounded-xl bg-slate-50 p-2.5',
              collapsed && 'justify-center bg-transparent p-0',
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700">
              {initials(user.name)}
            </span>
            {!collapsed ? (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{user.name}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {user.role_label || user.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="sr-only"
                aria-label="Sign out"
              >
                Sign out
              </button>
            )}
          </div>
        ) : (
          <div className={cn('space-y-2', collapsed && 'flex flex-col items-center')}>
            <Link
              to="/login"
              onClick={onNavigate}
              className="block rounded-xl border border-slate-200 px-3 py-2 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              {collapsed ? 'In' : 'Log in'}
            </Link>
            <Link
              to="/register"
              onClick={onNavigate}
              className="block rounded-xl bg-brand-600 px-3 py-2 text-center text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              {collapsed ? 'Up' : 'Get started'}
            </Link>
          </div>
        )}
      </div> */}
    </div>
  )
}

function SidebarItem({
  to,
  label,
  icon: Icon,
  end,
  badge = 0,
  active: forcedActive,
  onClick,
  collapsed,
  onNavigate,
}) {
  const className = ({ isActive } = {}) =>
    cn(
      'group flex items-center gap-3 rounded-lg py-2.5 text-sm font-medium transition',
      collapsed ? 'justify-center px-2' : 'px-3',
      isActive || forcedActive
        ? 'bg-brand-50 text-brand-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    )

  const content = (
    <>
      <span className="relative flex shrink-0 items-center justify-center">
        <Icon className="h-[18px] w-[18px]" />
        {collapsed && badge > 0 ? (
          <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
        ) : null}
      </span>
      {!collapsed ? (
        <>
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {badge > 0 ? (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
              {badge > 99 ? '99+' : badge}
            </span>
          ) : null}
        </>
      ) : null}
    </>
  )

  if (to) {
    return (
      <NavLink
        to={to}
        end={end}
        onClick={onNavigate}
        title={collapsed ? label : undefined}
        className={className}
      >
        {content}
      </NavLink>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={cn(className(), 'w-full text-left')}
    >
      {content}
    </button>
  )
}
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Bookmark,
  Briefcase,
  Building2,
  ChevronDown,
  GraduationCap,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Brand } from '../Brand'
import { NotificationBell } from './NotificationBell'
import { LanguageSwitcher } from './LanguageSwitcher'
import { useAuthStore } from '../../stores/authStore'
import { useConversations } from '../../hooks/useChat'
import { useUiStore } from '../../stores/uiStore'
import { cn, initials } from '../../lib/format'
import { roleLabel } from '../../lib/enums'

const publicLinks = [
  { to: '/jobs', labelKey: 'nav.jobs', icon: Briefcase },
  { to: '/trainings', labelKey: 'nav.trainings', icon: GraduationCap },
  { to: '/companies', labelKey: 'nav.companies', icon: Building2 },
]

export function Navbar() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const setMobileSidebarOpen = useUiStore((state) => state.setMobileSidebarOpen)
  const mobileMenuOpen = useUiStore((state) => state.mobileMenuOpen)
  const toggleMobileMenu = useUiStore((state) => state.toggleMobileMenu)
  const closeMobileMenu = useUiStore((state) => state.closeMobileMenu)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const conversationsQuery = useConversations({ enabled: Boolean(user) })

  const unreadMessages = (conversationsQuery.data?.data || []).reduce(
    (total, conversation) => total + (conversation.unread_count || 0),
    0,
  )

  useEffect(() => {
    if (!menuOpen) return undefined
    const handler = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])

  useEffect(() => {
    closeMobileMenu()
  }, [pathname, closeMobileMenu])

  const isAdmin = user?.role === 'ADMIN'
  const isRecruiter = user?.role === 'RECRUITER'
  const dashboardPath = '/dashboard'

  async function handleLogout() {
    setMenuOpen(false)
    await logout()
    navigate('/')
  }

  const navLinkClass = ({ isActive }) =>
    cn(
      'rounded-lg px-3 py-2 text-sm font-medium transition',
      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    )

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex min-h-16 w-full items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
          {user ? (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label={t('nav.openNavigation')}
            >
              <Menu className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleMobileMenu}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 md:hidden"
              aria-label={t('nav.openNavigation')}
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <Brand />

          {!user ? (
            <nav className="ml-3 hidden items-center gap-1 md:flex" aria-label={t('nav.main')}>
              {publicLinks.map(({ to, labelKey }) => (
                <NavLink key={to} to={to} className={navLinkClass}>
                  {t(labelKey)}
                </NavLink>
              ))}
            </nav>
          ) : null}
        </div>
<div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
  <LanguageSwitcher className="mr-1 hidden lg:inline-flex" />
          {user ? (
            <>
              <NotificationBell />
              <Link
                to="/messages"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label={t('nav.messages')}
              >
                <MessageCircle className="h-5 w-5" />
                {unreadMessages > 0 ? (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {unreadMessages > 99 ? '99+' : unreadMessages}
                  </span>
                ) : null}
              </Link>

              <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />

              {isAdmin ? (
                <Link
                  to="/admin"
                  className="hidden items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 sm:inline-flex"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {t('nav.adminSpace')}
                </Link>
              ) : isRecruiter ? (
                <Link
                  to="/recruiter/offers/new"
                  className="hidden items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 sm:inline-flex"
                >
                  <Plus className="h-4 w-4" />
                  {t('nav.postOffer')}
                </Link>
              ) : (
                <Link
                  to="/saved"
                  className="hidden items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
                >
                  <Bookmark className="h-4 w-4" />
                  {t('nav.saved')}
                </Link>
              )}

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 py-1 pl-1 pr-1.5 transition hover:bg-slate-50 sm:pr-2.5"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700">
                    {initials(user.name)}
                  </span>
                  <span className="hidden max-w-28 truncate text-sm font-medium text-slate-700 sm:block">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown className="hidden h-4 w-4 text-slate-400 sm:block" />
                </button>

                {menuOpen ? (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
                  >
                    <div className="border-b border-slate-100 px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-slate-800">{user.name}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-brand-600">
                        {roleLabel(t, user)}
                      </p>
                    </div>
                    {/* <MenuLink to={dashboardPath} icon={LayoutDashboard} onClick={() => setMenuOpen(false)}>
                      Dashboard
                    </MenuLink>
                    {isRecruiter ? (
                      <>
                        <MenuLink to="/recruiter/offers" icon={Briefcase} onClick={() => setMenuOpen(false)}>
                          My offers
                        </MenuLink>
                        <MenuLink to="/recruiter/applications" icon={UserRound} onClick={() => setMenuOpen(false)}>
                          Applications
                        </MenuLink>
                      </>
                    ) : (
                      <>d
                        <MenuLink to="/applications" icon={Briefcase} onClick={() => setMenuOpen(false)}>
                          My applications
                        </MenuLink>
                        <MenuLink to="/saved" icon={Bookmark} onClick={() => setMenuOpen(false)}>
                          Saved offers
                        </MenuLink>
                      </>
                    )} */}
                    {/* <MenuLink to="/notifications" icon={Bell} onClick={() => setMenuOpen(false)}>
                      Notifications
                    </MenuLink>
                    <MenuLink to="/messages" icon={MessageCircle} onClick={() => setMenuOpen(false)}>
                      Messages
                    </MenuLink> */}
                    <MenuLink to="/profile" icon={UserRound} onClick={() => setMenuOpen(false)}>
                      {t('nav.profileSettings')}
                    </MenuLink>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      {t('nav.signOut')}
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
           <>
  <Link
    to="/login"
    className="hidden whitespace-nowrap rounded-lg px-2 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 sm:inline-flex sm:px-3"
  >
    {t('nav.logIn')}
  </Link>

  <Link
    to="/register"
    className="whitespace-nowrap rounded-lg bg-brand-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700 sm:rounded-xl sm:px-4 sm:py-2 sm:text-sm"
  >
    {t('nav.getStarted')}
  </Link>
</>
          )}
        </div>
      </div>

      {!user && mobileMenuOpen ? (
        <nav className="border-t border-slate-200 bg-white px-4 py-2 md:hidden" aria-label={t('nav.main')}>
          <div className="mb-2 md:hidden">
            <LanguageSwitcher className="w-full justify-center" />
          </div>
          {publicLinks.map(({ to, labelKey, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={closeMobileMenu}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )
              }
            >
              <Icon className="h-4 w-4" />
              {t(labelKey)}
            </NavLink>
          ))}
        </nav>
      ) : null}
    </header>
  )
}

function MenuLink({ to, icon: Icon, children, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
      role="menuitem"
    >
      <Icon className="h-4 w-4 text-slate-400" />
      {children}
    </Link>
  )
}

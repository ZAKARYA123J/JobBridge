import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Bookmark,
  Briefcase,
  Building2,
  ChevronDown,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  UserRound,
  X,
} from 'lucide-react'
import { Brand } from '../Brand'
import { useAuthStore } from '../../stores/authStore'
import { useUiStore } from '../../stores/uiStore'
import { cn, initials } from '../../lib/format'

const publicLinks = [
  { to: '/jobs', label: 'Jobs', icon: Briefcase },
  { to: '/trainings', label: 'Trainings', icon: GraduationCap },
  { to: '/companies', label: 'Companies', icon: Building2 },
]

export function Navbar() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const mobileMenuOpen = useUiStore((state) => state.mobileMenuOpen)
  const toggleMobileMenu = useUiStore((state) => state.toggleMobileMenu)
  const closeMobileMenu = useUiStore((state) => state.closeMobileMenu)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    const handler = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])

  const isRecruiter = user?.role === 'RECRUITER' || user?.role === 'ADMIN'

  const dashboardPath = isRecruiter ? '/recruiter' : '/dashboard'

  async function handleLogout() {
    setMenuOpen(false)
    closeMobileMenu()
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
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Brand />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {publicLinks.map(({ to, label }) => (
              <NavLink key={to} to={to} className={navLinkClass}>
                {label}
              </NavLink>
            ))}
            {user ? (
              <NavLink to={dashboardPath} className={navLinkClass}>
                Dashboard
              </NavLink>
            ) : null}
          </nav>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              {isRecruiter ? (
                <Link
                  to="/recruiter/offers/new"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  Post an offer
                </Link>
              ) : (
                <Link
                  to="/saved"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Bookmark className="h-4 w-4" />
                  Saved
                </Link>
              )}

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 py-1 pl-1 pr-2.5 transition hover:bg-slate-50"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700">
                    {initials(user.name)}
                  </span>
                  <span className="max-w-28 truncate text-sm font-medium text-slate-700">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown className="h-4 w-4 text-slate-400" />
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
                        {user.role_label || user.role}
                      </p>
                    </div>
                    <MenuLink to={dashboardPath} icon={LayoutDashboard} onClick={() => setMenuOpen(false)}>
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
                      <>
                        <MenuLink to="/applications" icon={Briefcase} onClick={() => setMenuOpen(false)}>
                          My applications
                        </MenuLink>
                        <MenuLink to="/saved" icon={Bookmark} onClick={() => setMenuOpen(false)}>
                          Saved offers
                        </MenuLink>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={toggleMobileMenu}
          className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 md:hidden"
          aria-label="Toggle menu"
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen ? (
        <div className="border-t border-slate-200 bg-white md:hidden">
          <nav className="container-page flex flex-col gap-1 py-4" aria-label="Mobile">
            {publicLinks.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={closeMobileMenu}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Icon className="h-4 w-4 text-slate-400" />
                {label}
              </NavLink>
            ))}
            {user ? (
              <>
                <NavLink
                  to={dashboardPath}
                  onClick={closeMobileMenu}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <LayoutDashboard className="h-4 w-4 text-slate-400" />
                  Dashboard
                </NavLink>
                <NavLink
                  to={isRecruiter ? '/recruiter/offers/new' : '/applications'}
                  onClick={closeMobileMenu}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  {isRecruiter ? <Plus className="h-4 w-4 text-slate-400" /> : <Briefcase className="h-4 w-4 text-slate-400" />}
                  {isRecruiter ? 'Post an offer' : 'My applications'}
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={closeMobileMenu}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-center text-sm font-semibold text-slate-700"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  onClick={closeMobileMenu}
                  className="rounded-xl bg-brand-600 px-3 py-2.5 text-center text-sm font-semibold text-white"
                >
                  Get started
                </Link>
              </div>
            )}
          </nav>
        </div>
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

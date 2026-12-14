import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Navbar } from './Navbar'
import { Sidebar } from './Sidebar'
import { Footer } from './Footer'
import { useRealtime } from '../../hooks/useRealtime'
import { useAuthStore } from '../../stores/authStore'
import { useUiStore } from '../../stores/uiStore'

export function AppLayout() {
  const { pathname } = useLocation()
  const isAuthenticated = useAuthStore((state) => Boolean(state.user && state.token))
  const token = useAuthStore((state) => state.token)
  const refreshUser = useAuthStore((state) => state.refreshUser)
  const closeMobileSidebar = useUiStore((state) => state.closeMobileSidebar)

  useRealtime()

  useEffect(() => {
    if (token) refreshUser()
  }, [token, refreshUser])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  useEffect(() => {
    if (!isAuthenticated) closeMobileSidebar()
  }, [isAuthenticated, closeMobileSidebar])

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <div className="flex flex-1">
        {isAuthenticated ? <Sidebar /> : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1">
            <Outlet />
          </main>
        {isAuthenticated ?null:  <Footer /> }
        </div>
      </div>
    </div>
  )
}

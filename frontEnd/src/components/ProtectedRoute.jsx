import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'

export function ProtectedRoute({ roles }) {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const location = useLocation()

  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}

export function CandidateProfileGuard() {
  const user = useAuthStore((state) => state.user)
  const location = useLocation()

  if (user?.role === 'CANDIDATE' && user.profile_completed === false) {
    return <Navigate to="/profile/setup" replace state={{ from: location.pathname + location.search }} />
  }

  return <Outlet />
}

export function PublicOnlyRoute({ children }) {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)

  if (token && user) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

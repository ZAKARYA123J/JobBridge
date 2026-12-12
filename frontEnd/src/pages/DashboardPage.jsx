import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { CandidateDashboardPage } from './CandidateDashboardPage'
import { RecruiterDashboardPage } from './RecruiterDashboardPage'

export function DashboardPage() {
  const role = useAuthStore((state) => state.user?.role)

  if (role === 'ADMIN') {
    return <Navigate to="/admin" replace />
  }

  if (role === 'RECRUITER') {
    return <RecruiterDashboardPage />
  }

  return <CandidateDashboardPage />
}

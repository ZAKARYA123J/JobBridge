import { useAuthStore } from '../stores/authStore'
import { CandidateDashboardPage } from './CandidateDashboardPage'
import { RecruiterDashboardPage } from './RecruiterDashboardPage'

export function DashboardPage() {
  const role = useAuthStore((state) => state.user?.role)

  if (role === 'RECRUITER' || role === 'ADMIN') {
    return <RecruiterDashboardPage />
  }

  return <CandidateDashboardPage />
}

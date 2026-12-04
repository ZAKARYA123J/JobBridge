import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { CandidateDashboardPage } from './pages/CandidateDashboardPage'
import { CompaniesPage } from './pages/CompaniesPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { MyApplicationsPage } from './pages/MyApplicationsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { OfferDetailPage } from './pages/OfferDetailPage'
import { OfferFormPage } from './pages/OfferFormPage'
import { OffersPage } from './pages/OffersPage'
import { RecruiterApplicationsPage } from './pages/RecruiterApplicationsPage'
import { RecruiterDashboardPage } from './pages/RecruiterDashboardPage'
import { RecruiterOffersPage } from './pages/RecruiterOffersPage'
import { RegisterPage } from './pages/RegisterPage'
import { SavedOffersPage } from './pages/SavedOffersPage'
import { queryClient } from './lib/queryClient'

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="jobs" element={<OffersPage />} />
            <Route path="trainings" element={<OffersPage presetType="TRAINING" />} />
            <Route path="companies" element={<CompaniesPage />} />
            <Route path="offers/:id" element={<OfferDetailPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="notifications" element={<NotificationsPage />} />
            </Route>

            <Route element={<ProtectedRoute roles={['CANDIDATE', 'ADMIN']} />}>
              <Route path="dashboard" element={<CandidateDashboardPage />} />
              <Route path="applications" element={<MyApplicationsPage />} />
              <Route path="saved" element={<SavedOffersPage />} />
            </Route>

            <Route element={<ProtectedRoute roles={['RECRUITER', 'ADMIN']} />}>
              <Route path="recruiter" element={<RecruiterDashboardPage />} />
              <Route path="recruiter/offers" element={<RecruiterOffersPage />} />
              <Route path="recruiter/offers/new" element={<OfferFormPage />} />
              <Route path="recruiter/offers/:id/edit" element={<OfferFormPage />} />
              <Route path="recruiter/applications" element={<RecruiterApplicationsPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

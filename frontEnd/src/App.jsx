import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { CandidateProfileGuard, ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute'
import { AdminDashboardPage } from './pages/AdminDashboardPage'
import { CandidateSetupPage } from './pages/CandidateSetupPage'
import { CandidateVideoRecordingPage } from './pages/CandidateVideoRecordingPage'
import { AdminUsersPage } from './pages/AdminUsersPage'
import { CompaniesPage } from './pages/CompaniesPage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { MessagesPage } from './pages/MessagesPage'
import { MyApplicationsPage } from './pages/MyApplicationsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { OfferDetailPage } from './pages/OfferDetailPage'
import { OfferFormPage } from './pages/OfferFormPage'
import { OffersPage } from './pages/OffersPage'
import { ProfilePage } from './pages/ProfilePage'
import { RecruiterApplicationsPage } from './pages/RecruiterApplicationsPage'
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
            <Route
              index
              element={
                <PublicOnlyRoute>
                  <HomePage />
                </PublicOnlyRoute>
              }
            />
            <Route path="jobs" element={<OffersPage />} />
            <Route path="internships" element={<OffersPage presetType="INTERNSHIP" />} />
            <Route path="companies" element={<CompaniesPage />} />
            <Route path="offers/:id" element={<OfferDetailPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="profile/setup" element={<CandidateSetupPage />} />

              <Route element={<CandidateProfileGuard />}>
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="messages" element={<MessagesPage />} />
                <Route path="messages/:conversationId" element={<MessagesPage />} />
                <Route path="profile" element={<ProfilePage />} />

                <Route element={<ProtectedRoute roles={['CANDIDATE']} />}>
                  <Route path="applications" element={<MyApplicationsPage />} />
                  <Route path="offers/:id/record-video" element={<CandidateVideoRecordingPage />} />
                  <Route path="saved" element={<SavedOffersPage />} />
                </Route>

                <Route element={<ProtectedRoute roles={['RECRUITER']} />}>
                  <Route path="recruiter" element={<Navigate to="/dashboard" replace />} />
                  <Route path="recruiter/offers" element={<RecruiterOffersPage />} />
                  <Route path="recruiter/offers/new" element={<OfferFormPage />} />
                  <Route path="recruiter/offers/:id/edit" element={<OfferFormPage />} />
                  <Route path="recruiter/applications" element={<RecruiterApplicationsPage />} />
                </Route>

                <Route element={<ProtectedRoute roles={['ADMIN']} />}>
                  <Route path="admin" element={<AdminDashboardPage />} />
                  <Route path="admin/users" element={<AdminUsersPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

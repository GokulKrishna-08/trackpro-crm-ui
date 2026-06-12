import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

import AppLayout           from './components/AppLayout'
import DashboardPage       from './pages/dashboard/DashboardPage'
import CustomerListPage    from './pages/customers/CustomerListPage'
import CustomerDetailPage  from './pages/customers/CustomerDetailPage'
import DealPipelinePage    from './pages/deals/DealPipelinePage'
import FollowupListPage    from './pages/followups/FollowupListPage'
import LoginPage           from './pages/auth/LoginPage'

// ── Route Guard Component ──────────────────────────────────────────────────
const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isLoggedIn = localStorage.getItem('trackpro_logged_in') === 'true'
  return isLoggedIn ? <>{children}</> : <Navigate to="/login" replace />
}

// ── Root Router Configuration ─────────────────────────────────────────────
const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<LoginPage />} />

        {/* Private Routes (Protected by RequireAuth) */}
        <Route
          path="/"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index                   element={<DashboardPage />}      />
          <Route path="customers"        element={<CustomerListPage />}   />
          <Route path="customers/:id"    element={<CustomerDetailPage />} />
          <Route path="deals"            element={<DealPipelinePage />}   />
          <Route path="followups"        element={<FollowupListPage />}   />
          {/* Catch-all — redirect unknown paths to dashboard */}
          <Route path="*"                element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App

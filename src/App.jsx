/**
 * App.jsx
 * --------
 * Root component that defines all routes for ClearPort.
 *
 * ROUTE STRUCTURE:
 * /                   — Public home (search page)
 * /doc/:id            — Public direct document link
 * /admin              — Redirects to /admin/dashboard or /admin/login
 * /admin/login        — Admin login page
 * /admin/dashboard    — Admin document list
 * /admin/upload       — Admin upload new letter
 * /admin/document/:id — Admin edit a document's container tags
 *
 * For junior devs:
 * - <Routes> renders the first <Route> that matches the current URL
 * - The `*` path is a catch-all — matches any URL not covered above (404)
 * - AdminGuard wraps protected routes and redirects to login if not authenticated
 */

import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '@/lib/auth-context'

// Public pages
import Home        from '@/pages/public/Home'
import DocPage     from '@/pages/public/DocPage'

// Admin pages
import AdminLogin         from '@/pages/admin/AdminLogin'
import AdminDashboard     from '@/pages/admin/AdminDashboard'
import AdminUpload        from '@/pages/admin/AdminUpload'
import AdminDocumentEdit  from '@/pages/admin/AdminDocumentEdit'

/**
 * AdminGuard
 * -----------
 * Protects any route that requires admin authentication.
 * If the user is not logged in, redirects to /admin/login.
 * While checking auth status, renders nothing (avoids flash of content).
 *
 * @param {{ children: React.ReactNode }} props
 */
function AdminGuard({ children }) {
  const { user, loading } = useAuth()

  // Still checking — render nothing to avoid a flash
  if (loading) return null

  // Not logged in — send to login page
  if (!user) return <Navigate to="/admin/login" replace />

  // Logged in — render the protected page
  return children
}

export default function App() {
  return (
    <Routes>

      {/* ── Public routes ── */}
      <Route path="/"        element={<Home />} />
      <Route path="/doc/:id" element={<DocPage />} />

      {/* /admin with no sub-path → redirect to dashboard */}
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

      {/* Admin login — public (obviously) */}
      <Route path="/admin/login" element={<AdminLogin />} />

      {/* ── Protected admin routes ── */}
      <Route
        path="/admin/dashboard"
        element={<AdminGuard><AdminDashboard /></AdminGuard>}
      />
      <Route
        path="/admin/upload"
        element={<AdminGuard><AdminUpload /></AdminGuard>}
      />
      <Route
        path="/admin/document/:id"
        element={<AdminGuard><AdminDocumentEdit /></AdminGuard>}
      />

      {/* ── 404 catch-all ── */}
      <Route
        path="*"
        element={
          <div className="min-h-screen flex items-center justify-center text-center px-6">
            <div>
              <p className="font-mono text-amber-glow text-6xl font-bold mb-4">404</p>
              <p className="text-ink-muted mb-6">This page doesn't exist.</p>
              <a href="/" className="text-port-blue hover:text-port-sky transition-colors text-sm">
                ← Back to search
              </a>
            </div>
          </div>
        }
      />
    </Routes>
  )
}

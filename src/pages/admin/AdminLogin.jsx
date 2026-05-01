/**
 * pages/admin/AdminLogin.jsx
 * ---------------------------
 * Login page for document administrators.
 * Only people who log in here can upload and manage customs letters.
 *
 * After successful login, Supabase sets a session cookie automatically.
 * The AuthProvider in auth-context.jsx picks this up and sets the user state.
 * AdminGuard in App.jsx then allows access to protected routes.
 *
 * For junior devs:
 * - supabase.auth.signInWithPassword sends email + password to Supabase
 * - If successful, Supabase returns a session with user details
 * - If the email/password is wrong, it returns an error we show to the user
 * - We also check that the user has a doc_admin_profiles row — extra safety check
 */

import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { Anchor, Eye, EyeOff, Shield, AlertTriangle } from 'lucide-react'
import { Spinner } from '@/components/ui'

export default function AdminLogin() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()

  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [showPw, setShowPw]       = useState(false)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')

  // If already logged in, skip the login page
  useEffect(() => {
    if (!authLoading && user) {
      navigate('/admin/dashboard', { replace: true })
    }
  }, [user, authLoading, navigate])

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    // Step 1: Sign in with Supabase Auth
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (authError) {
      setError(authError.message || 'Invalid email or password.')
      setLoading(false)
      return
    }

    // Step 2: Verify they have a doc_admin_profiles row
    // This is a second layer of security — just having a Supabase auth account
    // isn't enough, they also need to be registered as a doc admin.
    const { data: profile, error: profileError } = await supabase
      .from('doc_admin_profiles')
      .select('role')
      .eq('id', data.user.id)
      .single()

    if (profileError || !profile) {
      // Signed in but not a doc admin — sign them out immediately
      await supabase.auth.signOut()
      setError('Access denied. Your account is not registered as a document administrator.')
      setLoading(false)
      return
    }

    // Success — navigate to the dashboard
    navigate('/admin/dashboard', { replace: true })
    setLoading(false)
  }

  // While checking existing session, show nothing (avoids flicker)
  if (authLoading) return null

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4
                    bg-port-navy">

      {/* Background texture effect */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px]
                        rounded-full bg-amber-glow/3 blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-6 group">
            <div className="w-10 h-10 rounded-xl bg-amber-glow/10 border border-amber-glow/30
                            flex items-center justify-center">
              <Anchor size={20} className="text-amber-glow" />
            </div>
            <span className="font-display font-bold text-ink text-xl">
              Clear<span className="text-amber-glow">Port</span>
            </span>
          </Link>

          <h1 className="font-display text-2xl font-bold text-ink">Document Admin</h1>
          <p className="text-ink-muted text-sm mt-1">Authorised personnel only</p>
        </div>

        {/* Security badge */}
        <div className="flex items-center gap-2 bg-port-mid/20 border border-port-mid/40
                        rounded-lg px-4 py-2.5 mb-6">
          <Shield size={13} className="text-amber-glow flex-shrink-0" />
          <p className="text-xs text-ink-muted">
            This portal is restricted to registered document administrators.
          </p>
        </div>

        {/* Login form */}
        <div className="glass rounded-2xl p-7 border border-port-mid/50">
          <form onSubmit={handleLogin} className="space-y-4">

            {/* Email */}
            <div>
              <label className="block text-xs text-ink-muted mb-1.5 uppercase tracking-wider">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="cp-input"
                placeholder="admin@example.com"
                autoComplete="email"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs text-ink-muted mb-1.5 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="cp-input pr-11"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2
                             text-ink-faint hover:text-ink-muted transition-colors"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/30
                              rounded-lg px-3.5 py-3 text-sm text-red-400">
                <AlertTriangle size={15} className="flex-shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="cp-btn w-full h-11 mt-2"
            >
              {loading ? (
                <><Spinner size={16} /> Signing in…</>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        </div>

        {/* Back to public */}
        <p className="text-center mt-6">
          <Link
            to="/"
            className="text-xs text-ink-faint hover:text-ink-muted transition-colors"
          >
            ← Back to public search
          </Link>
        </p>
      </div>
    </div>
  )
}

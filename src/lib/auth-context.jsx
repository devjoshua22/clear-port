/**
 * lib/auth-context.jsx
 * ---------------------
 * Provides the currently logged-in admin user to any component in the app.
 *
 * HOW TO USE:
 * 1. Wrap your app with <AuthProvider> in main.jsx (already done)
 * 2. In any component, call: const { user, loading } = useAuth()
 * 3. `user` is null if not logged in, or the Supabase user object if logged in
 *
 * For junior devs:
 * - Context is React's way of sharing data without passing props through every component
 * - onAuthStateChange is a Supabase listener — it fires whenever the user logs in or out
 * - The `loading` flag prevents a flash of the login page before auth is checked
 */

import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'

// Create the context object — this is what components will consume
const AuthContext = createContext({ user: null, loading: true })

/**
 * AuthProvider
 * Wrap the entire app with this in main.jsx.
 * It listens for login/logout events and keeps the `user` state up to date.
 */
export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Step 1: Check if there's already an active session (e.g. page refresh)
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // Step 2: Listen for future login/logout events
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null)
      }
    )

    // Step 3: Clean up the listener when the component unmounts
    return () => subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

/**
 * useAuth
 * Hook that any component can call to get the current user.
 * Returns { user, loading }
 */
export function useAuth() {
  return useContext(AuthContext)
}

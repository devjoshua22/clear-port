/**
 * lib/supabase.js
 * ----------------
 * Creates and exports the Supabase client used throughout the app.
 *
 * ENVIRONMENT VARIABLES:
 * These come from a .env file in the project root (never commit that file!).
 * They are the same values as your existing logistics site because ClearPort
 * uses the same Supabase project — just different tables.
 *
 * For junior devs:
 * - import.meta.env is Vite's way of reading environment variables
 * - Variables must start with VITE_ to be accessible in browser code
 * - The anon key is safe to expose — Supabase RLS policies control access
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl  = import.meta.env.VITE_SUPABASE_URL
const supabaseKey  = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    '[ClearPort] Missing Supabase environment variables.\n' +
    'Create a .env file with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  )
}

export const supabase = createClient(supabaseUrl, supabaseKey)

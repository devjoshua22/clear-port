/**
 * components/ui/index.jsx
 * ------------------------
 * Small reusable UI primitives used throughout ClearPort.
 * All exported from one file to keep imports clean.
 *
 * Components:
 * - Spinner       — loading indicator
 * - Badge         — coloured status label
 * - EmptyState    — shown when search returns no results
 * - ErrorMessage  — shown when a query fails
 */

import { Loader2, FileX, AlertTriangle } from 'lucide-react'

/* ── Spinner ─────────────────────────────────────────────────────────────── */
/**
 * Animated loading spinner.
 * @param {{ size?: number, className?: string }} props
 */
export function Spinner({ size = 20, className = '' }) {
  return (
    <Loader2
      size={size}
      className={`animate-spin text-amber-glow ${className}`}
    />
  )
}

/* ── Badge ───────────────────────────────────────────────────────────────── */
/**
 * Small coloured label for status or metadata.
 * @param {{ children: React.ReactNode, variant?: 'amber'|'blue'|'green'|'red'|'gray' }} props
 */
export function Badge({ children, variant = 'gray' }) {
  const styles = {
    amber: 'bg-amber-glow/15 text-amber-glow border-amber-glow/30',
    blue:  'bg-port-blue/15 text-port-sky border-port-blue/30',
    green: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    red:   'bg-red-500/15 text-red-400 border-red-500/30',
    gray:  'bg-port-mid/40 text-ink-muted border-port-mid/50',
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs
                      font-medium border ${styles[variant]}`}>
      {children}
    </span>
  )
}

/* ── EmptyState ──────────────────────────────────────────────────────────── */
/**
 * Shown when a search returns no results.
 * @param {{ message?: string, hint?: string }} props
 */
export function EmptyState({
  message = 'No documents found',
  hint = 'Try a different container number',
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-14 h-14 rounded-full bg-port-mid/30 flex items-center
                      justify-center mb-4">
        <FileX size={24} className="text-ink-faint" />
      </div>
      <p className="text-ink font-medium mb-1">{message}</p>
      <p className="text-ink-muted text-sm">{hint}</p>
    </div>
  )
}

/* ── ErrorMessage ────────────────────────────────────────────────────────── */
/**
 * Shown when a Supabase query fails or an unexpected error occurs.
 * @param {{ message?: string }} props
 */
export function ErrorMessage({ message = 'Something went wrong. Please try again.' }) {
  return (
    <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/30
                    rounded-lg px-4 py-3 text-sm text-red-400">
      <AlertTriangle size={16} className="flex-shrink-0" />
      <p>{message}</p>
    </div>
  )
}

/* ── SkeletonCard ────────────────────────────────────────────────────────── */
/**
 * Placeholder card shown while search results are loading.
 * Matches the approximate shape of a DocumentResultCard.
 */
export function SkeletonCard() {
  return (
    <div className="glass rounded-xl p-5 space-y-3 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-4 bg-port-mid/60 rounded w-32" />
        <div className="h-5 bg-port-mid/40 rounded-full w-20" />
      </div>
      <div className="h-3 bg-port-mid/40 rounded w-48" />
      <div className="flex gap-2 pt-1">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-6 bg-port-mid/40 rounded w-24" />
        ))}
      </div>
    </div>
  )
}

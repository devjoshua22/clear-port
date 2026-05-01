/**
 * components/layout/Header.jsx
 * ------------------------------
 * The top navigation bar shown on all public pages.
 *
 * Intentionally minimal — this is a search-first tool, not a marketing site.
 * The header anchors the brand without stealing focus from the search.
 */

import { Link, useLocation } from 'react-router-dom'
import { Anchor } from 'lucide-react'

export default function Header() {
  const location = useLocation()

  // Don't show the "Search" link if we're already on the home page
  const isHome = location.pathname === '/'

  return (
    <header className="border-b border-port-mid/50 bg-port-navy/80 backdrop-blur-md sticky top-0 z-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">

        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-2.5 group"
          aria-label="ClearPort home"
        >
          {/* Anchor icon — maritime theme */}
          <div className="w-8 h-8 rounded-lg bg-amber-glow/10 border border-amber-glow/30
                          flex items-center justify-center
                          group-hover:bg-amber-glow/20 transition-colors">
            <Anchor size={16} className="text-amber-glow" />
          </div>

          <span className="font-display font-bold text-ink text-lg tracking-tight">
            Clear<span className="text-amber-glow">Port</span>
          </span>
        </Link>

        {/* Right side nav */}
        <nav className="flex items-center gap-4">
          {!isHome && (
            <Link
              to="/"
              className="text-sm text-ink-muted hover:text-ink transition-colors"
            >
              Search
            </Link>
          )}

          {/* Admin login link — subtle, not prominent */}
          <Link
            to="/admin/login"
            className="text-xs text-ink-faint hover:text-ink-muted transition-colors
                       border border-port-mid/50 hover:border-port-steel px-3 py-1.5
                       rounded-md"
          >
            Admin
          </Link>
        </nav>
      </div>
    </header>
  )
}

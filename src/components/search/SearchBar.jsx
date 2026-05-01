/**
 * components/search/SearchBar.jsx
 * ---------------------------------
 * The main search input on the public home page.
 *
 * DEBOUNCE:
 * We don't query Supabase on every single keystroke — that would be wasteful
 * and could hit rate limits. Instead we wait 400ms after the user stops typing,
 * then fire the query. This is called "debouncing".
 *
 * Implementation:
 * - On every keystroke, we update local state immediately (so the input feels responsive)
 * - We also set a timer for 400ms
 * - If another keystroke arrives before 400ms, we cancel the old timer and start a new one
 * - Only when 400ms passes with no new keystroke do we call onSearch
 *
 * For junior devs:
 * - useRef stores the timer ID across renders without causing re-renders
 * - clearTimeout cancels a pending setTimeout
 * - The useEffect cleanup function runs when the component unmounts or
 *   before the next effect runs — we use it to cancel pending timers
 *
 * Props:
 * - onSearch(query: string) — called with the cleaned query after debounce
 * - loading — shows a spinner inside the input while searching
 */

import { useState, useRef, useEffect } from 'react'
import { Search, X } from 'lucide-react'
import { Spinner } from '@/components/ui'

// How long to wait after the user stops typing before searching (milliseconds)
const DEBOUNCE_DELAY = 400

export default function SearchBar({ onSearch, loading }) {
  // The value shown in the input — updates on every keystroke
  const [value, setValue] = useState('')

  // Stores the setTimeout timer ID so we can cancel it if needed
  const timerRef = useRef(null)

  /**
   * handleChange
   * Called on every keystroke. Updates the displayed value and
   * resets the debounce timer.
   */
  function handleChange(e) {
    const newValue = e.target.value
    setValue(newValue)

    // Cancel the previous timer (if one is pending)
    if (timerRef.current) clearTimeout(timerRef.current)

    // Set a new timer — only fires if user stops typing for DEBOUNCE_DELAY ms
    timerRef.current = setTimeout(() => {
      // Always uppercase — container numbers are uppercase by standard
      onSearch(newValue.trim().toUpperCase())
    }, DEBOUNCE_DELAY)
  }

  /**
   * handleClear
   * Clears the input and immediately clears the search results
   */
  function handleClear() {
    setValue('')
    if (timerRef.current) clearTimeout(timerRef.current)
    onSearch('') // Immediately clear results
  }

  // Clean up the timer if the component unmounts while a timer is pending
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  return (
    <div className="relative w-full max-w-2xl mx-auto">

      {/* Search icon or spinner (left side of input) */}
      <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
        {loading
          ? <Spinner size={18} />
          : <Search size={18} className="text-ink-faint" />
        }
      </div>

      {/* The input field */}
      <input
        type="text"
        value={value}
        onChange={handleChange}
        placeholder="Enter container number — e.g. PCIU9191079"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"  /* Mobile: suggests uppercase keyboard */
        spellCheck={false}
        className="w-full h-14 pl-12 pr-12 rounded-xl
                   bg-port-dark border border-port-mid
                   text-ink font-mono text-base tracking-wider
                   placeholder-ink-faint placeholder:font-sans placeholder:tracking-normal
                   outline-none
                   focus:border-amber-glow/60 focus:ring-2 focus:ring-amber-glow/20
                   transition-all duration-200
                   shadow-port"
        aria-label="Container number search"
      />

      {/* Clear button (right side, only shown when there's text) */}
      {value && (
        <button
          onClick={handleClear}
          className="absolute right-4 top-1/2 -translate-y-1/2 p-1
                     text-ink-faint hover:text-ink transition-colors rounded"
          aria-label="Clear search"
        >
          <X size={16} />
        </button>
      )}

      {/* Format hint below the input */}
      <p className="text-xs text-ink-faint text-center mt-2.5">
        ISO 6346 format · 4 letters + 7 digits · partial search supported
      </p>
    </div>
  )
}

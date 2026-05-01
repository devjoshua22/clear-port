/**
 * components/layout/Footer.jsx
 * ------------------------------
 * Minimal footer. Just copyright and a note about what the tool is for.
 */

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-port-mid/30 mt-auto py-6 px-4">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center
                      justify-between gap-2 text-xs text-ink-faint">
        <p>© {year} ClearPort — Port Harcourt Customs Document Search</p>
        <p>Nigeria Customs Service Zone 'C' · OMT / WACT Terminal</p>
      </div>
    </footer>
  )
}

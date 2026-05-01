/**
 * components/document/DocumentModal.jsx
 * ---------------------------------------
 * Full-screen modal that shows the customs letter after a user clicks a result.
 *
 * CONTENTS:
 * - Left panel: document metadata (reference, date, terminal, containers list)
 * - Right panel: the actual document (PDF viewer or image viewer)
 * - Top bar: reference number + download button + close button
 *
 * The modal generates a fresh signed URL when it opens.
 * Signed URLs expire in 5 minutes — enough time to read a document.
 *
 * Props:
 * - document    : customs_documents record
 * - containers  : string[] — all container numbers in this letter
 * - searchQuery : the container number that was searched (for highlighting)
 * - onClose     : called when user closes the modal
 */

import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { downloadFile } from '@/lib/download'
import PDFViewer from './PDFViewer'
import {
  X, Download, Calendar, MapPin, Package,
  User, FileText, Copy, Check, Loader2
} from 'lucide-react'
import { Spinner, Badge } from '@/components/ui'

export default function DocumentModal({ document, containers, searchQuery, onClose }) {
  // Signed URL to the file in Supabase Storage
  const [fileUrl, setFileUrl] = useState(null)

  // Loading and error states for URL generation
  const [urlLoading, setUrlLoading] = useState(true)
  const [urlError, setUrlError]     = useState(null)

  // Whether the container list was copied to clipboard
  const [copied, setCopied] = useState(false)

  // Download in progress — shows spinner on the download button
  const [downloading, setDownloading] = useState(false)

  // ── Generate signed URL on mount ──────────────────────────────────────
  useEffect(() => {
    generateSignedUrl()
  }, [document.file_path])

  async function generateSignedUrl() {
    setUrlLoading(true)
    setUrlError(null)

    // 300 seconds = 5 minutes — enough to read a letter
    const { data, error } = await supabase.storage
      .from('customs-documents')
      .createSignedUrl(document.file_path, 300)

    if (error || !data?.signedUrl) {
      setUrlError('Could not load document. Please try again.')
      setUrlLoading(false)
      return
    }

    setFileUrl(data.signedUrl)
    setUrlLoading(false)
  }

  // ── Keyboard handler: ESC closes modal ────────────────────────────────
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') onClose()
  }, [onClose])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // ── Copy container list to clipboard ─────────────────────────────────
  async function copyContainerList() {
    const text = containers.join(', ')
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // ── Force a real file download ────────────────────────────────────────
  // We can't use a plain <a href download> because the file is on Supabase's
  // domain (a different origin). Browsers ignore the download attribute for
  // cross-origin URLs and just open the file in a new tab instead.
  // The fix: fetch as blob → create a local blob:// URL → click that.
  // See src/lib/download.js for the full explanation.
  async function handleDownload() {
    if (!fileUrl) return
    setDownloading(true)
    try {
      await downloadFile(fileUrl, document.original_filename)
    } catch (err) {
      console.error('[DocumentModal] download failed:', err)
      alert('Download failed. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  // ── Format date ───────────────────────────────────────────────────────
  const formattedDate = document.letter_date
    ? new Date(document.letter_date).toLocaleDateString('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      })
    : null

  const searchedContainer = searchQuery?.toUpperCase()

  return (
    // ── Backdrop ──
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {/* ── Modal panel ── */}
      <div className="relative w-full max-w-6xl mx-auto my-4 mx-4 flex flex-col
                      bg-port-dark border border-port-mid/60 rounded-2xl
                      shadow-port overflow-hidden animate-fade-up">

        {/* ── Top bar ── */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5
                        border-b border-port-mid/50 flex-shrink-0">
          <div className="flex items-center gap-3">
            <FileText size={16} className="text-amber-glow" />
            <span className="font-mono text-sm font-semibold text-ink">
              {document.reference_number || 'Customs Escort Letter'}
            </span>
            <Badge variant={document.file_type === 'pdf' ? 'blue' : 'gray'}>
              {document.file_type?.toUpperCase()}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            {/* Download button — fetches as blob then saves locally */}
            {fileUrl && (
              <button
                onClick={handleDownload}
                disabled={downloading}
                className="flex items-center gap-1.5 text-xs text-ink-muted
                           hover:text-amber-glow transition-colors px-3 py-1.5
                           border border-port-mid/50 hover:border-amber-glow/40 rounded-lg
                           disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {downloading
                  ? <><Loader2 size={13} className="animate-spin" /> Downloading…</>
                  : <><Download size={13} /> Download</>
                }
              </button>
            )}

            {/* Close button */}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-port-mid/60 text-ink-muted
                         hover:text-ink transition-colors"
              aria-label="Close document"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ── Body: sidebar + viewer ── */}
        <div className="flex flex-col lg:flex-row flex-1 min-h-0 overflow-hidden">

          {/* ── Left sidebar: metadata ── */}
          <aside className="w-full lg:w-72 flex-shrink-0 border-b lg:border-b-0
                            lg:border-r border-port-mid/50 overflow-y-auto p-5 space-y-5">

            {/* Date */}
            {formattedDate && (
              <MetaItem icon={<Calendar size={14} />} label="Date Issued">
                <p className="text-ink text-sm">{formattedDate}</p>
              </MetaItem>
            )}

            {/* Terminal */}
            {document.terminal && (
              <MetaItem icon={<MapPin size={14} />} label="Terminal">
                <p className="text-ink text-sm">{document.terminal} Terminal</p>
                {document.destination && (
                  <p className="text-ink-muted text-xs mt-0.5">{document.destination}</p>
                )}
              </MetaItem>
            )}

            {/* Escort type */}
            {document.escort_type && (
              <MetaItem icon={<Package size={14} />} label="Escort Type">
                <p className="text-ink text-sm">{document.escort_type}</p>
              </MetaItem>
            )}

            {/* Issuing officer */}
            {document.issuing_officer && (
              <MetaItem icon={<User size={14} />} label="Issuing Officer">
                <p className="text-ink text-sm">{document.issuing_officer}</p>
              </MetaItem>
            )}

            {/* Notes */}
            {document.notes && (
              <MetaItem icon={<FileText size={14} />} label="Notes">
                <p className="text-ink-muted text-xs leading-relaxed">{document.notes}</p>
              </MetaItem>
            )}

            {/* Container numbers list */}
            <div className="pt-3 border-t border-port-mid/40">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-ink-faint uppercase tracking-wider font-medium">
                  {containers.length} Container{containers.length !== 1 ? 's' : ''}
                </p>
                {/* Copy all button */}
                <button
                  onClick={copyContainerList}
                  className="flex items-center gap-1 text-xs text-ink-faint
                             hover:text-amber-glow transition-colors"
                  title="Copy all container numbers"
                >
                  {copied
                    ? <><Check size={11} /> Copied</>
                    : <><Copy size={11} /> Copy all</>
                  }
                </button>
              </div>

              {/* Container chips — the searched one is highlighted */}
              <div className="flex flex-col gap-1.5">
                {containers.map(cn => (
                  <span
                    key={cn}
                    className={`font-mono text-xs px-2.5 py-1.5 rounded-md border
                      ${cn === searchedContainer
                        ? 'bg-amber-glow/20 border-amber-glow/50 text-amber-glow font-semibold'
                        : 'bg-port-mid/30 border-port-mid/50 text-ink-muted'
                      }`}
                  >
                    {cn === searchedContainer ? `✓ ${cn}` : cn}
                  </span>
                ))}
              </div>
            </div>
          </aside>

          {/* ── Right panel: document viewer ── */}
          <div className="flex-1 overflow-auto">
            {urlLoading ? (
              <div className="flex items-center justify-center h-64 gap-3">
                <Spinner size={24} />
                <p className="text-ink-muted text-sm">Loading document…</p>
              </div>
            ) : urlError ? (
              <div className="flex flex-col items-center justify-center h-64 text-center px-6">
                <p className="text-red-400 text-sm mb-2">{urlError}</p>
                <button
                  onClick={generateSignedUrl}
                  className="text-xs text-port-blue hover:text-amber-glow transition-colors"
                >
                  Try again
                </button>
              </div>
            ) : document.file_type === 'pdf' ? (
              <PDFViewer url={fileUrl} />
            ) : (
              /* Image viewer for JPG/PNG/WEBP scans */
              <div className="flex items-center justify-center p-4 min-h-64">
                <img
                  src={fileUrl}
                  alt={document.original_filename}
                  className="max-w-full rounded-lg shadow-port"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * MetaItem
 * ---------
 * Small layout helper for sidebar metadata rows.
 * Icon + label + content, stacked vertically.
 */
function MetaItem({ icon, label, children }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-ink-faint text-xs
                      uppercase tracking-wider mb-1.5">
        {icon}
        <span>{label}</span>
      </div>
      {children}
    </div>
  )
}

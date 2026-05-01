/**
 * pages/public/DocPage.jsx
 * -------------------------
 * A direct-link page for a specific customs document.
 * URL format: /doc/:id
 *
 * USE CASE:
 * Your friend can share a direct link like:
 *   https://clearport.app/doc/abc-123-uuid
 * and the recipient immediately sees that specific letter — no search needed.
 *
 * This is useful when he's replying to a client message and wants to
 * send them the exact document without them having to know the container number.
 *
 * For junior devs:
 * - useParams() reads the :id from the URL
 * - We fetch the document and its containers, then show the modal-style viewer
 *   but embedded in the page (not as a floating modal)
 */

import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { downloadFile } from '@/lib/download'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import PDFViewer from '@/components/document/PDFViewer'
import { Spinner, Badge, ErrorMessage } from '@/components/ui'
import {
  Calendar, MapPin, Package, User,
  FileText, Download, Copy, Check, ArrowLeft, Loader2
} from 'lucide-react'

export default function DocPage() {
  // Get the document ID from the URL (/doc/:id)
  const { id } = useParams()

  const [document, setDocument]   = useState(null)
  const [containers, setContainers] = useState([])
  const [fileUrl, setFileUrl]     = useState(null)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState(null)
  const [copied, setCopied]       = useState(false)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    fetchDocument()
  }, [id])

  async function fetchDocument() {
    setLoading(true)
    setError(null)

    // Fetch document metadata
    const { data: doc, error: docError } = await supabase
      .from('customs_documents')
      .select('*')
      .eq('id', id)
      .single()

    if (docError || !doc) {
      setError('Document not found. The link may be invalid or the document may have been removed.')
      setLoading(false)
      return
    }

    setDocument(doc)

    // Fetch all container numbers for this document
    const { data: links } = await supabase
      .from('container_document_links')
      .select('container_number')
      .eq('document_id', id)
      .order('container_number')

    setContainers(links?.map(l => l.container_number) ?? [])

    // Generate a signed URL for the file
    const { data: signedData } = await supabase.storage
      .from('customs-documents')
      .createSignedUrl(doc.file_path, 300)

    setFileUrl(signedData?.signedUrl ?? null)
    setLoading(false)
  }

  async function copyContainerList() {
    await navigator.clipboard.writeText(containers.join(', '))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Force a real download using the blob pattern — see src/lib/download.js
  async function handleDownload() {
    if (!fileUrl) return
    setDownloading(true)
    try {
      await downloadFile(fileUrl, document.original_filename)
    } catch (err) {
      console.error('[DocPage] download failed:', err)
      alert('Download failed. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  const formattedDate = document?.letter_date
    ? new Date(document.letter_date).toLocaleDateString('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      })
    : null

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8">

        {/* Back link */}
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted
                     hover:text-ink transition-colors mb-6"
        >
          <ArrowLeft size={14} />
          Back to search
        </Link>

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-20 gap-3">
            <Spinner size={24} />
            <p className="text-ink-muted">Loading document…</p>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <ErrorMessage message={error} />
        )}

        {/* Document view */}
        {!loading && !error && document && (
          <div className="flex flex-col lg:flex-row gap-6">

            {/* ── Sidebar ── */}
            <aside className="w-full lg:w-72 flex-shrink-0 space-y-5">

              {/* Header card */}
              <div className="glass rounded-xl p-5 border border-port-mid/50">
                <div className="flex items-center gap-2 mb-4">
                  <FileText size={16} className="text-amber-glow" />
                  <span className="font-mono text-sm font-semibold text-ink">
                    {document.reference_number || 'Customs Letter'}
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  {formattedDate && (
                    <div className="flex items-start gap-2 text-ink-muted">
                      <Calendar size={13} className="mt-0.5 flex-shrink-0" />
                      <span>{formattedDate}</span>
                    </div>
                  )}
                  {document.terminal && (
                    <div className="flex items-start gap-2 text-ink-muted">
                      <MapPin size={13} className="mt-0.5 flex-shrink-0" />
                      <span>{document.terminal} Terminal</span>
                    </div>
                  )}
                  {document.escort_type && (
                    <div className="flex items-start gap-2 text-ink-muted">
                      <Package size={13} className="mt-0.5 flex-shrink-0" />
                      <span>{document.escort_type}</span>
                    </div>
                  )}
                  {document.issuing_officer && (
                    <div className="flex items-start gap-2 text-ink-muted">
                      <User size={13} className="mt-0.5 flex-shrink-0" />
                      <span>{document.issuing_officer}</span>
                    </div>
                  )}
                </div>

                {/* Download — blob pattern forces save-to-disk, not open in tab */}
                {fileUrl && (
                  <button
                    onClick={handleDownload}
                    disabled={downloading}
                    className="mt-4 flex items-center justify-center gap-2 w-full
                               cp-btn text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {downloading
                      ? <><Loader2 size={14} className="animate-spin" /> Downloading…</>
                      : <><Download size={14} /> Download Letter</>
                    }
                  </button>
                )}
              </div>

              {/* Container list */}
              {containers.length > 0 && (
                <div className="glass rounded-xl p-5 border border-port-mid/50">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs text-ink-faint uppercase tracking-wider">
                      {containers.length} Containers
                    </p>
                    <button
                      onClick={copyContainerList}
                      className="flex items-center gap-1 text-xs text-ink-faint
                                 hover:text-amber-glow transition-colors"
                    >
                      {copied ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {containers.map(cn => (
                      <span key={cn} className="font-mono text-xs px-2.5 py-1.5 rounded-md
                                                 border bg-port-mid/30 border-port-mid/50 text-ink-muted">
                        {cn}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </aside>

            {/* ── Document viewer ── */}
            <div className="flex-1 glass rounded-xl overflow-hidden border border-port-mid/50">
              {!fileUrl ? (
                <div className="flex items-center justify-center h-64">
                  <p className="text-ink-muted text-sm">Document preview unavailable</p>
                </div>
              ) : document.file_type === 'pdf' ? (
                <PDFViewer url={fileUrl} />
              ) : (
                <div className="p-4 flex justify-center">
                  <img
                    src={fileUrl}
                    alt={document.original_filename}
                    className="max-w-full rounded-lg"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}

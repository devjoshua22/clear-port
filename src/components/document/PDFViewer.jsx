/**
 * components/document/PDFViewer.jsx
 * -----------------------------------
 * Renders a PDF file inside the browser using PDF.js (Mozilla's open-source library).
 * No server required — everything runs in the browser.
 *
 * HOW PDF.js WORKS:
 * 1. We load the PDF from a signed URL into PDF.js
 * 2. PDF.js gives us a document object with N pages
 * 3. For each page, we create an HTML <canvas> element
 * 4. PDF.js renders the page onto the canvas
 * 5. The user sees the rendered PDF page as an image in the browser
 *
 * WHY CANVAS?
 * PDFs are not HTML — they're a completely different format. The only way to
 * display them without a plugin is to draw them as images onto <canvas> elements.
 *
 * Props:
 * - url: string — signed URL to the PDF file in Supabase Storage
 */

import { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import { Spinner } from '@/components/ui'
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react'

// PDF.js needs a "worker" — a separate JS file that does the heavy PDF parsing
// in the background so it doesn't freeze the browser UI.
// We load it from the CDN to avoid bundling it ourselves.
pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs`

export default function PDFViewer({ url }) {
  // Ref to hold the PDF.js document object (not a React state — we don't need re-renders)
  const pdfDocRef = useRef(null)

  // Array of canvas refs — one per page
  const canvasRefs = useRef([])

  // Total number of pages in the PDF
  const [numPages, setNumPages] = useState(0)

  // Current page being viewed
  const [currentPage, setCurrentPage] = useState(1)

  // Zoom level (1 = 100%, 1.5 = 150%, etc.)
  const [scale, setScale] = useState(1.4)

  // Loading state
  const [loading, setLoading] = useState(true)

  // Error state
  const [error, setError] = useState(null)

  // ── Load the PDF when the URL changes ─────────────────────────────────
  useEffect(() => {
    if (!url) return

    setLoading(true)
    setError(null)
    setCurrentPage(1)

    async function loadPdf() {
      try {
        // Load the PDF document from the signed URL
        const loadingTask = pdfjsLib.getDocument(url)
        const pdf = await loadingTask.promise

        pdfDocRef.current = pdf
        setNumPages(pdf.numPages)

        // Pre-allocate canvas refs array
        canvasRefs.current = Array(pdf.numPages).fill(null).map(() => ({ current: null }))

        setLoading(false)

        // Render the first page immediately after loading
        await renderPage(1, pdf, scale)
      } catch (err) {
        console.error('[PDFViewer] Failed to load PDF:', err)
        setError('Failed to load document. The preview link may have expired.')
        setLoading(false)
      }
    }

    loadPdf()
  }, [url])

  // ── Re-render when page or scale changes ──────────────────────────────
  useEffect(() => {
    if (pdfDocRef.current && !loading) {
      renderPage(currentPage, pdfDocRef.current, scale)
    }
  }, [currentPage, scale])

  /**
   * renderPage
   * ----------
   * Renders a specific page number onto its canvas element.
   * @param {number} pageNum - 1-indexed page number
   * @param {PDFDocumentProxy} pdf - PDF.js document
   * @param {number} scaleVal - zoom level
   */
  async function renderPage(pageNum, pdf, scaleVal) {
    try {
      const page = await pdf.getPage(pageNum)
      const viewport = page.getViewport({ scale: scaleVal })

      // Find the canvas element for this page
      const canvas = document.getElementById(`pdf-page-${pageNum}`)
      if (!canvas) return

      const context = canvas.getContext('2d')

      // Set the canvas size to match the page dimensions at the current scale
      canvas.height = viewport.height
      canvas.width  = viewport.width

      // Render the page onto the canvas
      await page.render({
        canvasContext: context,
        viewport: viewport,
      }).promise
    } catch (err) {
      console.error(`[PDFViewer] Failed to render page ${pageNum}:`, err)
    }
  }

  // ── Navigation helpers ─────────────────────────────────────────────────
  const goToPrev = () => setCurrentPage(p => Math.max(1, p - 1))
  const goToNext = () => setCurrentPage(p => Math.min(numPages, p + 1))

  const zoomIn  = () => setScale(s => Math.min(3, +(s + 0.2).toFixed(1)))
  const zoomOut = () => setScale(s => Math.max(0.6, +(s - 0.2).toFixed(1)))

  // ── Render ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <Spinner size={28} />
        <p className="text-ink-muted text-sm">Loading document…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-16 px-6">
        <p className="text-red-400 text-sm">{error}</p>
        <p className="text-ink-faint text-xs mt-2">
          Close and re-open the document to try again.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col">

      {/* ── Controls bar ── */}
      <div className="flex items-center justify-between gap-4 px-4 py-3
                      bg-port-dark border-b border-port-mid/50 flex-wrap gap-y-2">

        {/* Page navigation */}
        <div className="flex items-center gap-2">
          <button
            onClick={goToPrev}
            disabled={currentPage === 1}
            className="p-1.5 rounded-lg hover:bg-port-mid/60 text-ink-muted
                       hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed
                       transition-colors"
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
          </button>

          <span className="text-xs text-ink-muted font-mono min-w-[70px] text-center">
            Page {currentPage} / {numPages}
          </span>

          <button
            onClick={goToNext}
            disabled={currentPage === numPages}
            className="p-1.5 rounded-lg hover:bg-port-mid/60 text-ink-muted
                       hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed
                       transition-colors"
            aria-label="Next page"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={zoomOut}
            disabled={scale <= 0.6}
            className="p-1.5 rounded-lg hover:bg-port-mid/60 text-ink-muted
                       hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed
                       transition-colors"
            aria-label="Zoom out"
          >
            <ZoomOut size={16} />
          </button>

          <span className="text-xs text-ink-muted font-mono min-w-[44px] text-center">
            {Math.round(scale * 100)}%
          </span>

          <button
            onClick={zoomIn}
            disabled={scale >= 3}
            className="p-1.5 rounded-lg hover:bg-port-mid/60 text-ink-muted
                       hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed
                       transition-colors"
            aria-label="Zoom in"
          >
            <ZoomIn size={16} />
          </button>
        </div>
      </div>

      {/* ── Canvas (PDF page render area) ── */}
      <div className="overflow-auto bg-port-navy p-4 flex justify-center">
        <canvas
          id={`pdf-page-${currentPage}`}
          className="pdf-canvas rounded shadow-port"
        />
      </div>

    </div>
  )
}

/**
 * pages/admin/AdminUpload.jsx
 * ----------------------------
 * The upload page for document administrators.
 * This is the most important admin page — it's how letters get into the system.
 *
 * STEP-BY-STEP FLOW:
 * Step 1 — File selection
 *   Admin picks a PDF or image file. We show a preview immediately.
 *   For PDFs: we run OCR in the background to auto-detect container numbers.
 *   For images: OCR is skipped, admin enters numbers manually.
 *
 * Step 2 — OCR Review
 *   The auto-detected container numbers appear as chips.
 *   Admin can remove incorrect ones and add any that were missed.
 *
 * Step 3 — Metadata
 *   Admin fills in: reference number, letter date, terminal, escort type,
 *   issuing officer, notes. All optional except makes searching better.
 *
 * Step 4 — Submit
 *   We upload the file to Supabase Storage, insert the document record,
 *   then insert all the container number links. Done.
 *
 * For junior devs:
 * - The upload happens in stages: file → database record → container links
 * - If the database insert fails after a successful file upload, we try to
 *   clean up the orphaned file (best-effort)
 * - We use a local `step` state to show/hide different sections of the form
 */

import { useState, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { extractContainerNumbersFromPdf } from '@/lib/ocr'
import * as pdfjsLib from 'pdfjs-dist'
import OcrReview from '@/components/admin/OcrReview'
import { Spinner } from '@/components/ui'
import {
  Upload, FileText, Image, ArrowLeft, ArrowRight,
  CheckCircle2, AlertTriangle, Anchor, X
} from 'lucide-react'

// PDF.js worker (same as PDFViewer.jsx)
pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs`

// Terminal options based on the NCS letters we've seen
const TERMINALS = ['OMT', 'WACT', 'Apapa', 'Tin Can', 'Other']

export default function AdminUpload() {
  const navigate  = useNavigate()
  const { user }  = useAuth()

  // ── File state ─────────────────────────────────────────────────────────
  const [file, setFile]           = useState(null)       // The File object
  const [filePreview, setFilePreview] = useState(null)   // Blob URL for image preview
  const [fileType, setFileType]   = useState(null)       // 'pdf' | 'image'
  const fileInputRef              = useRef(null)

  // ── OCR state ──────────────────────────────────────────────────────────
  const [ocrRunning, setOcrRunning]   = useState(false)  // OCR in progress
  const [ocrDetected, setOcrDetected] = useState([])     // Numbers found by OCR
  const [confirmed, setConfirmed]     = useState([])     // Numbers admin confirmed

  // ── Form metadata ──────────────────────────────────────────────────────
  const [meta, setMeta] = useState({
    reference_number: '',
    letter_date:      '',
    terminal:         '',
    escort_type:      '',
    issuing_officer:  '',
    destination:      'Kingsoo Bonded Warehouse, Port Harcourt',
    notes:            '',
  })

  // ── Submit state ───────────────────────────────────────────────────────
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [success, setSuccess]       = useState(false)

  // ── Current step (1-3) ─────────────────────────────────────────────────
  // 1 = file pick, 2 = OCR review + containers, 3 = metadata + save
  const [step, setStep] = useState(1)

  /**
   * handleFileSelect
   * Triggered when admin picks a file from the file picker.
   * Determines file type and kicks off OCR for PDFs.
   */
  async function handleFileSelect(e) {
    const selected = e.target.files?.[0]
    if (!selected) return

    // Determine file type
    const isPdf = selected.type === 'application/pdf'
    const isImage = selected.type.startsWith('image/')

    if (!isPdf && !isImage) {
      alert('Only PDF and image files (JPG, PNG, WEBP) are supported.')
      return
    }

    // Clear previous state
    setFile(selected)
    setConfirmed([])
    setOcrDetected([])
    setFileType(isPdf ? 'pdf' : 'image')

    // Create a preview URL for images
    if (isImage) {
      setFilePreview(URL.createObjectURL(selected))
    } else {
      setFilePreview(null)
    }

    // Move to step 2 immediately
    setStep(2)

    // Run OCR on PDFs
    if (isPdf) {
      setOcrRunning(true)
      try {
        // Read the file as an ArrayBuffer so PDF.js can parse it
        const arrayBuffer = await selected.arrayBuffer()
        const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        const found = await extractContainerNumbersFromPdf(pdfDoc)

        setOcrDetected(found)
        setConfirmed(found) // Pre-confirm everything — admin removes errors
      } catch (err) {
        console.error('[AdminUpload] OCR failed:', err)
        // OCR failed — admin will enter manually. Not a critical error.
        setOcrDetected([])
        setConfirmed([])
      } finally {
        setOcrRunning(false)
      }
    }
  }

  function updateMeta(field, value) {
    setMeta(prev => ({ ...prev, [field]: value }))
  }

  /**
   * handleSubmit
   * The full save pipeline:
   * 1. Upload file to Supabase Storage
   * 2. Insert customs_documents record
   * 3. Insert container_document_links rows (one per container number)
   */
  async function handleSubmit(e) {
    e.preventDefault()

    if (!file) return
    if (confirmed.length === 0) {
      setSubmitError('Please add at least one container number before saving.')
      return
    }

    setSubmitting(true)
    setSubmitError('')

    // ── Step 1: Upload file ──────────────────────────────────────────────
    // Build a clean filename: YYYY-MM/timestamp-originalname
    const datePrefix = new Date().toISOString().slice(0, 7) // e.g. '2026-04'
    const safeName   = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
    const storagePath = `letters/${datePrefix}/${Date.now()}-${safeName}`

    const { error: uploadError } = await supabase.storage
      .from('customs-documents')
      .upload(storagePath, file, {
        contentType: file.type,
        upsert: false, // Don't overwrite if file already exists
      })

    if (uploadError) {
      setSubmitError('File upload failed: ' + uploadError.message)
      setSubmitting(false)
      return
    }

    // ── Step 2: Insert document record ───────────────────────────────────
    const { data: docRecord, error: insertError } = await supabase
      .from('customs_documents')
      .insert({
        uploaded_by:      user.id,
        file_path:        storagePath,
        file_type:        fileType,
        original_filename: file.name,
        reference_number: meta.reference_number || null,
        letter_date:      meta.letter_date || null,
        terminal:         meta.terminal || null,
        escort_type:      meta.escort_type || null,
        issuing_officer:  meta.issuing_officer || null,
        destination:      meta.destination || null,
        notes:            meta.notes || null,
      })
      .select()
      .single()

    if (insertError) {
      // Clean up the uploaded file since the DB insert failed
      await supabase.storage.from('customs-documents').remove([storagePath])
      setSubmitError('Failed to save document record: ' + insertError.message)
      setSubmitting(false)
      return
    }

    // ── Step 3: Insert container number links ────────────────────────────
    const linkRows = confirmed.map(cn => ({
      document_id:      docRecord.id,
      container_number: cn.toUpperCase(),
    }))

    const { error: linksError } = await supabase
      .from('container_document_links')
      .insert(linkRows)

    if (linksError) {
      // Document saved but links failed — partial success
      // The document will exist but won't be searchable by container number
      // Admin can fix this via the edit page
      console.error('[AdminUpload] container links insert failed:', linksError)
      setSubmitError(
        `Document saved but ${confirmed.length} container links failed. ` +
        `Please use the edit page to re-add them. Error: ${linksError.message}`
      )
      setSubmitting(false)
      setSuccess(true) // Still consider it a success — doc is saved
      return
    }

    setSubmitting(false)
    setSuccess(true)
  }

  // ── Success screen ─────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/30
                          flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 size={32} className="text-emerald-400" />
          </div>
          <h2 className="font-display text-2xl font-bold text-ink mb-2">Letter Uploaded</h2>
          <p className="text-ink-muted mb-2">
            <strong className="text-amber-glow font-mono">{confirmed.length}</strong> container
            number{confirmed.length !== 1 ? 's' : ''} linked successfully.
          </p>
          <p className="text-ink-muted text-sm mb-8">
            The letter is now searchable by any of those container numbers.
          </p>
          <div className="flex gap-3 justify-center">
            <Link to="/admin/dashboard" className="cp-btn">
              Back to Dashboard
            </Link>
            <button
              onClick={() => {
                // Reset for another upload
                setFile(null); setFilePreview(null); setFileType(null)
                setOcrDetected([]); setConfirmed([])
                setMeta({ reference_number: '', letter_date: '', terminal: '',
                  escort_type: '', issuing_officer: '',
                  destination: 'Kingsoo Bonded Warehouse, Port Harcourt', notes: '' })
                setStep(1); setSuccess(false); setSubmitError('')
                if (fileInputRef.current) fileInputRef.current.value = ''
              }}
              className="cp-btn-ghost"
            >
              Upload Another
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── Main upload form ───────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col bg-port-navy">

      {/* ── Header ── */}
      <header className="border-b border-port-mid/50 bg-port-dark/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Anchor size={16} className="text-amber-glow" />
            <span className="font-display font-bold text-ink">
              Clear<span className="text-amber-glow">Port</span>
            </span>
          </div>
          <Link
            to="/admin/dashboard"
            className="flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink transition-colors"
          >
            <ArrowLeft size={14} />
            Dashboard
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-8">

        {/* ── Page title + step indicator ── */}
        <div className="mb-8">
          <h1 className="font-display text-2xl font-bold text-ink mb-1">Upload Customs Letter</h1>
          <p className="text-ink-muted text-sm">
            Upload a Nigeria Customs Service escort approval letter and tag it with container numbers.
          </p>

          {/* Step pills */}
          <div className="flex items-center gap-2 mt-4">
            {['Select File', 'Review Containers', 'Details & Save'].map((label, i) => {
              const stepNum = i + 1
              const isActive = step === stepNum
              const isDone   = step > stepNum
              return (
                <div key={label} className="flex items-center gap-2">
                  <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs
                                   font-medium border transition-colors
                    ${isActive
                      ? 'bg-amber-glow/20 border-amber-glow/50 text-amber-glow'
                      : isDone
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                        : 'bg-port-mid/20 border-port-mid/40 text-ink-faint'
                    }`}>
                    <span className="w-4 h-4 rounded-full flex items-center justify-center
                                     text-[10px] font-bold
                                     bg-current/20">
                      {isDone ? '✓' : stepNum}
                    </span>
                    <span className="hidden sm:inline">{label}</span>
                  </div>
                  {i < 2 && <div className="w-4 h-px bg-port-mid/50" />}
                </div>
              )
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* ══════════════════════════════════════════════════════════════
              STEP 1 — File Selection
          ══════════════════════════════════════════════════════════════ */}
          <div className="glass rounded-xl border border-port-mid/50 p-6">
            <h2 className="font-semibold text-ink mb-4 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-glow/20 text-amber-glow
                               text-xs flex items-center justify-center font-bold">1</span>
              Select File
            </h2>

            {/* Drop zone / file picker */}
            {!file ? (
              <label
                className="flex flex-col items-center justify-center w-full h-40
                           border-2 border-dashed border-port-mid hover:border-amber-glow/50
                           rounded-xl cursor-pointer transition-colors group"
              >
                <Upload size={28} className="text-ink-faint group-hover:text-amber-glow
                                              transition-colors mb-3" />
                <p className="text-ink-muted text-sm font-medium">
                  Click to select a file
                </p>
                <p className="text-ink-faint text-xs mt-1">PDF, JPG, PNG, or WEBP</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            ) : (
              /* File selected — show info + option to change */
              <div className="flex items-center gap-4 p-4 bg-port-mid/20 rounded-xl border
                              border-port-mid/40">
                <div className="w-10 h-10 rounded-lg bg-port-mid/60 flex items-center
                                justify-center flex-shrink-0">
                  {fileType === 'pdf'
                    ? <FileText size={20} className="text-amber-glow" />
                    : <Image size={20} className="text-port-sky" />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-ink font-medium truncate">{file.name}</p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {(file.size / 1024).toFixed(0)} KB · {fileType?.toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null); setFilePreview(null); setFileType(null)
                    setOcrDetected([]); setConfirmed([])
                    setStep(1)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                  className="p-1.5 text-ink-faint hover:text-red-400 transition-colors rounded-lg
                             hover:bg-red-500/10"
                  title="Remove file"
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </div>

          {/* ══════════════════════════════════════════════════════════════
              STEP 2 — OCR Review & Container Numbers
          ══════════════════════════════════════════════════════════════ */}
          {step >= 2 && (
            <div className="glass rounded-xl border border-port-mid/50 p-6">
              <h2 className="font-semibold text-ink mb-4 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-glow/20 text-amber-glow
                                 text-xs flex items-center justify-center font-bold">2</span>
                Container Numbers
                {ocrRunning && (
                  <span className="flex items-center gap-1.5 text-xs text-ink-muted font-normal ml-1">
                    <Spinner size={13} />
                    Running OCR…
                  </span>
                )}
              </h2>

              {ocrRunning ? (
                <div className="flex items-center gap-3 py-6 justify-center">
                  <Spinner size={20} />
                  <p className="text-ink-muted text-sm">
                    Scanning PDF for container numbers…
                  </p>
                </div>
              ) : (
                <OcrReview
                  detected={ocrDetected}
                  confirmed={confirmed}
                  onChange={setConfirmed}
                />
              )}

              {/* Next step button */}
              {!ocrRunning && (
                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    disabled={confirmed.length === 0}
                    className="cp-btn"
                  >
                    Next: Add Details
                    <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════
              STEP 3 — Metadata & Save
          ══════════════════════════════════════════════════════════════ */}
          {step >= 3 && (
            <div className="glass rounded-xl border border-port-mid/50 p-6">
              <h2 className="font-semibold text-ink mb-5 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-glow/20 text-amber-glow
                                 text-xs flex items-center justify-center font-bold">3</span>
                Letter Details
                <span className="text-ink-faint text-xs font-normal ml-1">(all optional but recommended)</span>
              </h2>

              <div className="grid sm:grid-cols-2 gap-4">

                {/* Reference number */}
                <div className="sm:col-span-2">
                  <label className="block text-xs text-ink-muted uppercase tracking-wider mb-1.5">
                    NCS Reference Number
                  </label>
                  <input
                    type="text"
                    value={meta.reference_number}
                    onChange={e => updateMeta('reference_number', e.target.value)}
                    placeholder="e.g. NCS/PHC/ON/FOU/00"
                    className="cp-input font-mono"
                  />
                </div>

                {/* Letter date */}
                <div>
                  <label className="block text-xs text-ink-muted uppercase tracking-wider mb-1.5">
                    Date on Letter
                  </label>
                  <input
                    type="date"
                    value={meta.letter_date}
                    onChange={e => updateMeta('letter_date', e.target.value)}
                    className="cp-input"
                  />
                </div>

                {/* Terminal */}
                <div>
                  <label className="block text-xs text-ink-muted uppercase tracking-wider mb-1.5">
                    Terminal
                  </label>
                  <select
                    value={meta.terminal}
                    onChange={e => updateMeta('terminal', e.target.value)}
                    className="cp-input appearance-none cursor-pointer"
                  >
                    <option value="">Select terminal…</option>
                    {TERMINALS.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                {/* Escort type */}
                <div>
                  <label className="block text-xs text-ink-muted uppercase tracking-wider mb-1.5">
                    Escort Type
                  </label>
                  <input
                    type="text"
                    value={meta.escort_type}
                    onChange={e => updateMeta('escort_type', e.target.value)}
                    placeholder="e.g. 15X40FT, 9X40FT"
                    className="cp-input"
                  />
                </div>

                {/* Issuing officer */}
                <div>
                  <label className="block text-xs text-ink-muted uppercase tracking-wider mb-1.5">
                    Issuing Officer
                  </label>
                  <input
                    type="text"
                    value={meta.issuing_officer}
                    onChange={e => updateMeta('issuing_officer', e.target.value)}
                    placeholder="e.g. M E OBAJIMI"
                    className="cp-input"
                  />
                </div>

                {/* Destination */}
                <div className="sm:col-span-2">
                  <label className="block text-xs text-ink-muted uppercase tracking-wider mb-1.5">
                    Destination
                  </label>
                  <input
                    type="text"
                    value={meta.destination}
                    onChange={e => updateMeta('destination', e.target.value)}
                    className="cp-input"
                  />
                </div>

                {/* Notes */}
                <div className="sm:col-span-2">
                  <label className="block text-xs text-ink-muted uppercase tracking-wider mb-1.5">
                    Notes (internal only — not shown publicly)
                  </label>
                  <textarea
                    value={meta.notes}
                    onChange={e => updateMeta('notes', e.target.value)}
                    rows={2}
                    placeholder="Any additional notes about this letter…"
                    className="cp-input resize-none"
                  />
                </div>
              </div>

              {/* Submit error */}
              {submitError && (
                <div className="mt-5 flex items-start gap-2.5 bg-red-500/10 border
                                border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-400">
                  <AlertTriangle size={15} className="flex-shrink-0 mt-0.5" />
                  <p>{submitError}</p>
                </div>
              )}

              {/* Action buttons */}
              <div className="mt-6 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting || confirmed.length === 0}
                  className="cp-btn h-11 px-6"
                >
                  {submitting ? (
                    <><Spinner size={16} /> Uploading…</>
                  ) : (
                    <>
                      <Upload size={16} />
                      Upload & Save ({confirmed.length} container{confirmed.length !== 1 ? 's' : ''})
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="cp-btn-ghost h-11"
                  disabled={submitting}
                >
                  <ArrowLeft size={15} />
                  Back
                </button>
              </div>
            </div>
          )}
        </form>
      </main>
    </div>
  )
}

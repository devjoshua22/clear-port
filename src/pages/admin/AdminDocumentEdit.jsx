/**
 * pages/admin/AdminDocumentEdit.jsx
 * -----------------------------------
 * Edit page for an existing customs document.
 * Reached from the dashboard when admin clicks the edit (pencil) icon.
 *
 * WHAT CAN BE EDITED:
 * 1. All metadata fields (reference, date, terminal, etc.)
 * 2. Container number tags — add new ones, remove incorrect ones
 * 3. Replace the file (re-upload a better scan — keeps all tags)
 *
 * For junior devs:
 * - useParams() reads the :id from the URL e.g. /admin/document/abc-123
 * - We load the document + all its container links on mount
 * - Saving happens in two parts: UPDATE the document row, then sync the links
 * - "Sync links" means: delete all existing links, insert the new confirmed list
 *   This is simpler than diffing which ones to add/remove
 */

import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import * as pdfjsLib from 'pdfjs-dist'
import { extractContainerNumbersFromPdf } from '@/lib/ocr'
import OcrReview from '@/components/admin/OcrReview'
import { Spinner, Badge, ErrorMessage } from '@/components/ui'
import {
  ArrowLeft, Save, Upload, FileText, Image,
  CheckCircle2, AlertTriangle, Anchor, X, RefreshCw
} from 'lucide-react'

pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs`

const TERMINALS = ['OMT', 'WACT', 'Apapa', 'Tin Can', 'Other']

export default function AdminDocumentEdit() {
  const { id }    = useParams()
  const navigate  = useNavigate()
  const { user }  = useAuth()

  // Document data loaded from Supabase
  const [document, setDocument]     = useState(null)
  const [containers, setContainers] = useState([]) // current confirmed list

  // UI state
  const [loading, setLoading]       = useState(true)
  const [saving, setSaving]         = useState(false)
  const [loadError, setLoadError]   = useState(null)
  const [saveError, setSaveError]   = useState('')
  const [saved, setSaved]           = useState(false)

  // Metadata form (mirrors the document fields)
  const [meta, setMeta] = useState({
    reference_number: '',
    letter_date:      '',
    terminal:         '',
    escort_type:      '',
    issuing_officer:  '',
    destination:      '',
    notes:            '',
  })

  // File replacement state
  const [newFile, setNewFile]         = useState(null)
  const [newFileType, setNewFileType] = useState(null)
  const [ocrRunning, setOcrRunning]   = useState(false)
  const [ocrDetected, setOcrDetected] = useState([])
  const [replacing, setReplacing]     = useState(false) // show replace section
  const fileInputRef                  = useRef(null)

  // ── Load document on mount ─────────────────────────────────────────────
  useEffect(() => {
    loadDocument()
  }, [id])

  async function loadDocument() {
    setLoading(true)
    setLoadError(null)

    // Fetch document + all its container links in one query
    const { data: doc, error: docError } = await supabase
      .from('customs_documents')
      .select('*')
      .eq('id', id)
      .single()

    if (docError || !doc) {
      setLoadError('Document not found.')
      setLoading(false)
      return
    }

    setDocument(doc)
    setMeta({
      reference_number: doc.reference_number || '',
      letter_date:      doc.letter_date || '',
      terminal:         doc.terminal || '',
      escort_type:      doc.escort_type || '',
      issuing_officer:  doc.issuing_officer || '',
      destination:      doc.destination || 'Kingsoo Bonded Warehouse, Port Harcourt',
      notes:            doc.notes || '',
    })

    // Load container links
    const { data: links } = await supabase
      .from('container_document_links')
      .select('container_number')
      .eq('document_id', id)
      .order('container_number')

    setContainers(links?.map(l => l.container_number) ?? [])
    setLoading(false)
  }

  function updateMeta(field, value) {
    setMeta(prev => ({ ...prev, [field]: value }))
  }

  /**
   * handleNewFileSelect
   * Admin selects a replacement file. Runs OCR if it's a PDF.
   */
  async function handleNewFileSelect(e) {
    const selected = e.target.files?.[0]
    if (!selected) return

    const isPdf    = selected.type === 'application/pdf'
    const isImage  = selected.type.startsWith('image/')
    if (!isPdf && !isImage) return

    setNewFile(selected)
    setNewFileType(isPdf ? 'pdf' : 'image')
    setOcrDetected([])

    if (isPdf) {
      setOcrRunning(true)
      try {
        const arrayBuffer = await selected.arrayBuffer()
        const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        const found = await extractContainerNumbersFromPdf(pdfDoc)
        setOcrDetected(found)
        // Merge new detections with existing confirmed list
        const merged = [...new Set([...containers, ...found])]
        setContainers(merged)
      } catch (err) {
        console.warn('[AdminDocumentEdit] OCR error:', err)
      } finally {
        setOcrRunning(false)
      }
    }
  }

  /**
   * handleSave
   * Saves metadata updates and syncs container links.
   * Optionally uploads a new file if one was selected.
   */
  async function handleSave(e) {
    e.preventDefault()
    setSaveError('')
    setSaving(true)
    setSaved(false)

    // ── Optional: upload replacement file ────────────────────────────────
    let newFilePath = document.file_path
    let newFileTypeStr = document.file_type

    if (newFile) {
      const datePrefix  = new Date().toISOString().slice(0, 7)
      const safeName    = newFile.name.replace(/[^a-zA-Z0-9._-]/g, '-')
      const storagePath = `letters/${datePrefix}/${Date.now()}-${safeName}`

      const { error: uploadError } = await supabase.storage
        .from('customs-documents')
        .upload(storagePath, newFile, { contentType: newFile.type, upsert: false })

      if (uploadError) {
        setSaveError('File upload failed: ' + uploadError.message)
        setSaving(false)
        return
      }

      // Delete old file (best-effort — don't fail the whole save if this fails)
      await supabase.storage.from('customs-documents').remove([document.file_path])

      newFilePath    = storagePath
      newFileTypeStr = newFileType
    }

    // ── Update document metadata ─────────────────────────────────────────
    const { error: updateError } = await supabase
      .from('customs_documents')
      .update({
        reference_number:  meta.reference_number || null,
        letter_date:       meta.letter_date || null,
        terminal:          meta.terminal || null,
        escort_type:       meta.escort_type || null,
        issuing_officer:   meta.issuing_officer || null,
        destination:       meta.destination || null,
        notes:             meta.notes || null,
        file_path:         newFilePath,
        file_type:         newFileTypeStr,
        original_filename: newFile ? newFile.name : document.original_filename,
      })
      .eq('id', id)

    if (updateError) {
      setSaveError('Failed to update document: ' + updateError.message)
      setSaving(false)
      return
    }

    // ── Sync container links ─────────────────────────────────────────────
    // Delete all existing links, then re-insert the confirmed list.
    // This is simpler than diffing additions/removals.
    const { error: deleteError } = await supabase
      .from('container_document_links')
      .delete()
      .eq('document_id', id)

    if (deleteError) {
      setSaveError('Failed to update container links: ' + deleteError.message)
      setSaving(false)
      return
    }

    if (containers.length > 0) {
      const { error: insertError } = await supabase
        .from('container_document_links')
        .insert(containers.map(cn => ({
          document_id:      id,
          container_number: cn.toUpperCase(),
        })))

      if (insertError) {
        setSaveError('Failed to save container numbers: ' + insertError.message)
        setSaving(false)
        return
      }
    }

    setSaving(false)
    setSaved(true)

    // Reload to reflect any changes
    await loadDocument()
    setNewFile(null)
    setReplacing(false)

    // Clear the saved indicator after 3 seconds
    setTimeout(() => setSaved(false), 3000)
  }

  // ── Loading / error states ─────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-3">
        <Spinner size={22} />
        <span className="text-ink-muted">Loading document…</span>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-sm w-full text-center">
          <ErrorMessage message={loadError} />
          <Link to="/admin/dashboard" className="mt-4 inline-block text-sm text-port-blue hover:text-amber-glow transition-colors">
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  // ── Main render ────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col bg-port-navy">

      {/* Header */}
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

        {/* Page title */}
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold text-ink mb-1">Edit Document</h1>
          <div className="flex items-center gap-2 text-sm text-ink-muted">
            <FileText size={14} />
            <span className="font-mono">{document.original_filename}</span>
            <Badge variant={document.file_type === 'pdf' ? 'blue' : 'gray'}>
              {document.file_type?.toUpperCase()}
            </Badge>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">

          {/* ── Container numbers ── */}
          <div className="glass rounded-xl border border-port-mid/50 p-6">
            <h2 className="font-semibold text-ink mb-4">Container Numbers</h2>
            <OcrReview
              detected={ocrDetected}
              confirmed={containers}
              onChange={setContainers}
            />
          </div>

          {/* ── Metadata ── */}
          <div className="glass rounded-xl border border-port-mid/50 p-6">
            <h2 className="font-semibold text-ink mb-5">Letter Details</h2>

            <div className="grid sm:grid-cols-2 gap-4">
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
                  {TERMINALS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs text-ink-muted uppercase tracking-wider mb-1.5">
                  Escort Type
                </label>
                <input
                  type="text"
                  value={meta.escort_type}
                  onChange={e => updateMeta('escort_type', e.target.value)}
                  placeholder="e.g. 15X40FT"
                  className="cp-input"
                />
              </div>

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

              <div className="sm:col-span-2">
                <label className="block text-xs text-ink-muted uppercase tracking-wider mb-1.5">
                  Notes (internal)
                </label>
                <textarea
                  value={meta.notes}
                  onChange={e => updateMeta('notes', e.target.value)}
                  rows={2}
                  className="cp-input resize-none"
                />
              </div>
            </div>
          </div>

          {/* ── Replace file (optional) ── */}
          <div className="glass rounded-xl border border-port-mid/50 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-ink">Replace File</h2>
              <button
                type="button"
                onClick={() => setReplacing(!replacing)}
                className="flex items-center gap-1.5 text-xs text-ink-muted
                           hover:text-amber-glow transition-colors"
              >
                <RefreshCw size={12} />
                {replacing ? 'Cancel' : 'Replace scan'}
              </button>
            </div>

            {!replacing ? (
              <p className="text-xs text-ink-faint">
                Current file: <span className="font-mono text-ink-muted">{document.original_filename}</span>.
                Click "Replace scan" above if you want to upload a better version.
              </p>
            ) : (
              <div className="space-y-4">
                <label className="flex flex-col items-center justify-center w-full h-28
                                   border-2 border-dashed border-port-mid hover:border-amber-glow/50
                                   rounded-xl cursor-pointer transition-colors group">
                  <Upload size={22} className="text-ink-faint group-hover:text-amber-glow transition-colors mb-2" />
                  <p className="text-ink-muted text-sm">
                    {newFile ? newFile.name : 'Click to select replacement file'}
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    onChange={handleNewFileSelect}
                    className="hidden"
                  />
                </label>

                {ocrRunning && (
                  <div className="flex items-center gap-2 text-sm text-ink-muted">
                    <Spinner size={14} />
                    Running OCR on new file…
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Save error / success ── */}
          {saveError && <ErrorMessage message={saveError} />}

          {saved && (
            <div className="flex items-center gap-2.5 bg-emerald-500/10 border
                            border-emerald-500/30 rounded-lg px-4 py-3 text-sm text-emerald-400">
              <CheckCircle2 size={16} />
              Document saved successfully.
            </div>
          )}

          {/* ── Actions ── */}
          <div className="flex items-center gap-3 pb-4">
            <button
              type="submit"
              disabled={saving || containers.length === 0}
              className="cp-btn h-11 px-6"
            >
              {saving ? (
                <><Spinner size={16} /> Saving…</>
              ) : (
                <><Save size={16} /> Save Changes</>
              )}
            </button>

            <Link to="/admin/dashboard" className="cp-btn-ghost h-11">
              Cancel
            </Link>

            {/* Public view link */}
            <Link
              to={`/doc/${id}`}
              target="_blank"
              className="ml-auto text-xs text-ink-faint hover:text-port-blue transition-colors"
            >
              View public page ↗
            </Link>
          </div>
        </form>
      </main>
    </div>
  )
}

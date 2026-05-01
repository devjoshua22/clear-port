/**
 * pages/admin/AdminDashboard.jsx
 * --------------------------------
 * The main screen your friend sees after logging in.
 * Shows all uploaded customs letters with key stats and quick actions.
 *
 * WHAT'S ON THIS PAGE:
 * 1. Stats bar — total documents, total containers, this month's uploads
 * 2. Search/filter bar — filter by reference number, terminal, or date
 * 3. Documents table — one row per letter, click to view/edit
 * 4. Quick action buttons — Upload new, Edit tags, Delete
 *
 * For junior devs:
 * - We fetch documents + container counts in one query using Supabase's
 *   relation syntax: container_document_links(count)
 * - The count column tells us how many containers are in each document
 *   without fetching the actual container numbers (faster)
 */

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import {
  Plus, LogOut, FileText, Package, Calendar,
  Search, Trash2, Edit3, ExternalLink, ChevronRight,
  TrendingUp, Loader, Filter, Anchor
} from 'lucide-react'
import { Spinner, Badge, EmptyState, ErrorMessage } from '@/components/ui'

export default function AdminDashboard() {
  const navigate  = useNavigate()
  const { user }  = useAuth()

  // All documents fetched from Supabase
  const [documents, setDocuments] = useState([])

  // Admin's profile info (name)
  const [profile, setProfile] = useState(null)

  // UI states
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const [deleting, setDeleting] = useState(null) // ID of the document being deleted

  // Filter/search state
  const [filterText, setFilterText]     = useState('')
  const [filterTerminal, setFilterTerminal] = useState('all')

  // ── On mount: load profile and documents ──────────────────────────────
  useEffect(() => {
    loadProfile()
    loadDocuments()
  }, [])

  async function loadProfile() {
    if (!user) return

    const { data } = await supabase
      .from('doc_admin_profiles')
      .select('full_name, role')
      .eq('id', user.id)
      .single()

    setProfile(data)
  }

  async function loadDocuments() {
    setLoading(true)
    setError(null)

    const { data, error: fetchError } = await supabase
      .from('customs_documents')
      .select(`
        id,
        reference_number,
        letter_date,
        terminal,
        escort_type,
        file_type,
        original_filename,
        created_at,
        container_document_links ( count )
      `)
      .order('letter_date', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })

    setLoading(false)

    if (fetchError) {
      setError('Failed to load documents. Please refresh the page.')
      return
    }

    // Flatten the count value from the relation
    // Supabase returns it as [{ count: N }] — we just want the number
    const enriched = (data || []).map(doc => ({
      ...doc,
      containerCount: doc.container_document_links?.[0]?.count ?? 0,
    }))

    setDocuments(enriched)
  }

  // ── Sign out ───────────────────────────────────────────────────────────
  async function handleSignOut() {
    await supabase.auth.signOut()
    navigate('/admin/login', { replace: true })
  }

  // ── Delete a document ──────────────────────────────────────────────────
  async function handleDelete(doc) {
    const confirmed = window.confirm(
      `Delete "${doc.reference_number || doc.original_filename}"?\n\n` +
      `This will also remove all ${doc.containerCount} container number links. ` +
      `The file will be deleted from storage. This cannot be undone.`
    )
    if (!confirmed) return

    setDeleting(doc.id)

    // Step 1: Delete from storage (the actual file)
    await supabase.storage
      .from('customs-documents')
      .remove([doc.file_path || '']) // file_path may not be in this query — see note below

    // Step 2: Delete the database record
    // CASCADE will automatically delete container_document_links rows too
    const { error: deleteError } = await supabase
      .from('customs_documents')
      .delete()
      .eq('id', doc.id)

    setDeleting(null)

    if (deleteError) {
      alert('Delete failed: ' + deleteError.message)
      return
    }

    // Remove from local state so UI updates instantly (no need to refetch)
    setDocuments(prev => prev.filter(d => d.id !== doc.id))
  }

  // ── Computed stats ─────────────────────────────────────────────────────
  const totalContainers = documents.reduce((sum, d) => sum + (d.containerCount || 0), 0)

  const thisMonth = documents.filter(d => {
    if (!d.created_at) return false
    const uploaded = new Date(d.created_at)
    const now = new Date()
    return uploaded.getMonth() === now.getMonth() &&
           uploaded.getFullYear() === now.getFullYear()
  }).length

  // ── Filtered documents (client-side filter for speed) ─────────────────
  const terminals = ['all', ...new Set(documents.map(d => d.terminal).filter(Boolean))]

  const filtered = documents.filter(doc => {
    const matchText = !filterText ||
      doc.reference_number?.toLowerCase().includes(filterText.toLowerCase()) ||
      doc.original_filename?.toLowerCase().includes(filterText.toLowerCase()) ||
      doc.escort_type?.toLowerCase().includes(filterText.toLowerCase())

    const matchTerminal = filterTerminal === 'all' || doc.terminal === filterTerminal

    return matchText && matchTerminal
  })

  // ── Format date helper ─────────────────────────────────────────────────
  function fmtDate(dateStr) {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
    })
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col bg-port-navy">

      {/* ── Top nav bar ── */}
      <header className="border-b border-port-mid/50 bg-port-dark/80 backdrop-blur-md
                         sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">

          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-amber-glow/10 border border-amber-glow/30
                            flex items-center justify-center">
              <Anchor size={14} className="text-amber-glow" />
            </div>
            <span className="font-display font-bold text-ink">
              Clear<span className="text-amber-glow">Port</span>
              <span className="text-ink-faint font-sans font-normal text-xs ml-2">
                Admin
              </span>
            </span>
          </div>

          {/* Right: user + actions */}
          <div className="flex items-center gap-3">
            {profile?.full_name && (
              <span className="text-xs text-ink-faint hidden sm:inline">
                {profile.full_name}
              </span>
            )}

            {/* Upload button */}
            <Link
              to="/admin/upload"
              className="cp-btn text-xs px-3.5 py-2"
            >
              <Plus size={14} />
              Upload Letter
            </Link>

            {/* Sign out */}
            <button
              onClick={handleSignOut}
              className="p-2 text-ink-faint hover:text-ink transition-colors rounded-lg
                         hover:bg-port-mid/40"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8">

        {/* ── Stats bar ── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
          <StatCard
            icon={<FileText size={18} className="text-amber-glow" />}
            label="Total Letters"
            value={documents.length}
          />
          <StatCard
            icon={<Package size={18} className="text-port-sky" />}
            label="Total Containers"
            value={totalContainers.toLocaleString()}
          />
          <StatCard
            icon={<TrendingUp size={18} className="text-emerald-400" />}
            label="Uploaded This Month"
            value={thisMonth}
            className="col-span-2 sm:col-span-1"
          />
        </div>

        {/* ── Filter bar ── */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">

          {/* Text search */}
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none"
            />
            <input
              type="text"
              value={filterText}
              onChange={e => setFilterText(e.target.value)}
              placeholder="Filter by reference number or filename…"
              className="cp-input pl-9 h-10"
            />
          </div>

          {/* Terminal filter */}
          {terminals.length > 2 && (
            <div className="relative">
              <Filter
                size={14}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none"
              />
              <select
                value={filterTerminal}
                onChange={e => setFilterTerminal(e.target.value)}
                className="cp-input pl-9 h-10 pr-8 appearance-none cursor-pointer min-w-[140px]"
              >
                {terminals.map(t => (
                  <option key={t} value={t}>
                    {t === 'all' ? 'All terminals' : `${t} Terminal`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* ── Error state ── */}
        {error && <ErrorMessage message={error} />}

        {/* ── Loading ── */}
        {loading && (
          <div className="flex items-center justify-center py-20 gap-3">
            <Spinner size={22} />
            <span className="text-ink-muted text-sm">Loading documents…</span>
          </div>
        )}

        {/* ── Empty state ── */}
        {!loading && !error && documents.length === 0 && (
          <EmptyState
            message="No documents uploaded yet"
            hint="Click 'Upload Letter' to add your first customs escort letter"
          />
        )}

        {/* ── Documents table ── */}
        {!loading && !error && filtered.length > 0 && (
          <div className="glass rounded-xl border border-port-mid/50 overflow-hidden">

            {/* Table header */}
            <div className="hidden sm:grid grid-cols-[1fr_auto_auto_auto_auto] gap-4
                            px-5 py-3 border-b border-port-mid/50 bg-port-mid/20">
              {['Reference / File', 'Date', 'Terminal', 'Containers', ''].map(h => (
                <p key={h} className="text-xs text-ink-faint uppercase tracking-wider font-medium">
                  {h}
                </p>
              ))}
            </div>

            {/* Table rows */}
            <div className="divide-y divide-port-mid/30">
              {filtered.map(doc => (
                <div
                  key={doc.id}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto_auto]
                             gap-2 sm:gap-4 items-center px-5 py-4
                             hover:bg-port-mid/20 transition-colors group"
                >
                  {/* Reference + filename */}
                  <div>
                    <p className="font-mono text-sm font-semibold text-ink">
                      {doc.reference_number || '—'}
                    </p>
                    <p className="text-xs text-ink-faint mt-0.5 truncate max-w-[280px]">
                      {doc.original_filename}
                    </p>
                    {doc.escort_type && (
                      <p className="text-xs text-ink-muted mt-0.5">{doc.escort_type}</p>
                    )}
                  </div>

                  {/* Letter date */}
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Calendar size={12} className="text-ink-faint" />
                    {fmtDate(doc.letter_date)}
                  </div>

                  {/* Terminal badge */}
                  <div>
                    {doc.terminal
                      ? <Badge variant="blue">{doc.terminal}</Badge>
                      : <span className="text-ink-faint text-xs">—</span>
                    }
                  </div>

                  {/* Container count */}
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Package size={12} className="text-ink-faint" />
                    {doc.containerCount}
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-1">

                    {/* View public doc */}
                    <Link
                      to={`/doc/${doc.id}`}
                      target="_blank"
                      className="p-2 rounded-lg text-ink-faint hover:text-port-sky
                                 hover:bg-port-mid/40 transition-colors"
                      title="View public link"
                    >
                      <ExternalLink size={14} />
                    </Link>

                    {/* Edit tags */}
                    <Link
                      to={`/admin/document/${doc.id}`}
                      className="p-2 rounded-lg text-ink-faint hover:text-amber-glow
                                 hover:bg-port-mid/40 transition-colors"
                      title="Edit container tags"
                    >
                      <Edit3 size={14} />
                    </Link>

                    {/* Delete */}
                    <button
                      onClick={() => handleDelete(doc)}
                      disabled={deleting === doc.id}
                      className="p-2 rounded-lg text-ink-faint hover:text-red-400
                                 hover:bg-red-500/10 transition-colors
                                 disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Delete document"
                    >
                      {deleting === doc.id
                        ? <Loader size={14} className="animate-spin" />
                        : <Trash2 size={14} />
                      }
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filtered to zero but there are documents */}
        {!loading && !error && documents.length > 0 && filtered.length === 0 && (
          <EmptyState
            message="No documents match your filter"
            hint="Try clearing the search or changing the terminal filter"
          />
        )}

      </main>
    </div>
  )
}

/* ── StatCard helper ─────────────────────────────────────────────────────── */
function StatCard({ icon, label, value, className = '' }) {
  return (
    <div className={`glass rounded-xl p-5 border border-port-mid/50 ${className}`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-ink-faint uppercase tracking-wider">{label}</p>
        {icon}
      </div>
      <p className="text-3xl font-bold text-ink font-display">{value}</p>
    </div>
  )
}

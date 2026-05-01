/**
 * pages/public/Home.jsx
 * ----------------------
 * The public-facing search page — the first thing anyone sees when they
 * open ClearPort.
 *
 * FLOW:
 * 1. User lands on page — sees the hero + search bar
 * 2. User types a container number
 * 3. After 400ms (debounce in SearchBar), handleSearch is called
 * 4. We query Supabase: find all documents that contain this container number
 * 5. Results appear as DocumentResultCards below the search bar
 * 6. User clicks a result → DocumentModal opens with the full letter
 * 7. User closes modal → results still visible, can open another
 *
 * PARTIAL SEARCH:
 * We use Supabase's .ilike() operator which supports partial matching.
 * So 'PCIU919' will match 'PCIU9191079', 'PCIU9191079', etc.
 * This helps when the user only remembers part of the container number.
 *
 * For junior devs:
 * - The query joins container_document_links → customs_documents in one shot
 * - We group the results by document_id so we don't show duplicate cards
 *   if a container number somehow appears twice in the same document
 */

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import SearchBar from '@/components/search/SearchBar'
import DocumentResultCard from '@/components/search/DocumentResultCard'
import DocumentModal from '@/components/document/DocumentModal'
import { SkeletonCard, EmptyState, ErrorMessage } from '@/components/ui'
import { Anchor, FileSearch, Shield } from 'lucide-react'

export default function Home() {
  // The current search query (set by SearchBar via debounce)
  const [query, setQuery] = useState('')

  // Array of { document, containers[] } — one item per matched letter
  const [results, setResults] = useState([])

  // UI states
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState(null)
  const [searched, setSearched] = useState(false) // true once a search has been done

  // The document currently open in the modal (null = modal closed)
  const [activeDocument, setActiveDocument]     = useState(null)
  const [activeContainers, setActiveContainers] = useState([])

  /**
   * handleSearch
   * Called by SearchBar after debounce.
   * Queries Supabase for documents matching the container number.
   *
   * @param {string} q - The uppercased container number query
   */
  async function handleSearch(q) {
    setQuery(q)

    // Empty query — clear results without showing "no results"
    if (!q || q.length < 3) {
      setResults([])
      setSearched(false)
      return
    }

    setLoading(true)
    setError(null)
    setSearched(true)

    // ── Supabase query ──────────────────────────────────────────────────
    // Step 1: Find all container_document_links where container_number matches
    //         Use .ilike() for case-insensitive partial matching
    //         '%' is a wildcard in SQL LIKE patterns
    const { data: links, error: linksError } = await supabase
      .from('container_document_links')
      .select(`
        container_number,
        document_id,
        customs_documents (
          id,
          reference_number,
          letter_date,
          terminal,
          escort_type,
          destination,
          issuing_officer,
          file_path,
          file_type,
          original_filename,
          notes
        )
      `)
      .ilike('container_number', `%${q}%`)
      .limit(20) // Max 20 results — more than enough

    setLoading(false)

    if (linksError) {
      console.error('[Home] Supabase query error:', linksError)
      setError('Search failed. Please check your connection and try again.')
      setResults([])
      return
    }

    if (!links || links.length === 0) {
      setResults([])
      return
    }

    // ── Step 2: Group by document ────────────────────────────────────────
    // Multiple container numbers from the same letter will produce multiple
    // links rows. We group them so each document appears only once.
    const documentMap = new Map()

    for (const link of links) {
      const doc = link.customs_documents
      if (!doc) continue

      if (!documentMap.has(doc.id)) {
        documentMap.set(doc.id, { document: doc, matchedContainers: new Set() })
      }
      documentMap.get(doc.id).matchedContainers.add(link.container_number)
    }

    // ── Step 3: For each matched document, fetch ALL its container numbers ──
    // We only searched for a partial match, so there might be containers in
    // the same letter that don't match the search — we still show them all.
    const enriched = []

    for (const [docId, { document }] of documentMap) {
      const { data: allLinks } = await supabase
        .from('container_document_links')
        .select('container_number')
        .eq('document_id', docId)
        .order('container_number')

      enriched.push({
        document,
        containers: allLinks?.map(l => l.container_number) ?? [],
      })
    }

    setResults(enriched)
  }

  /**
   * openDocument
   * Called when a result card is clicked.
   */
  function openDocument(document, containers) {
    setActiveDocument(document)
    setActiveContainers(containers)
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1">

        {/* ── Hero section ── */}
        <section className="pt-16 pb-12 px-4 sm:px-6 text-center">

          {/* Animated anchor icon */}
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-glow/10 border border-amber-glow/20
                            flex items-center justify-center shadow-glow">
              <Anchor size={32} className="text-amber-glow" />
            </div>
          </div>

          {/* Headline */}
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold
                         text-ink mb-4 leading-tight">
            Find Any <span className="text-amber-glow">Customs Letter</span>
          </h1>

          {/* Subheadline */}
          <p className="text-ink-muted text-base sm:text-lg max-w-xl mx-auto mb-3 leading-relaxed">
            Enter a container number to instantly retrieve the Nigeria Customs Service
            escort approval letter it belongs to.
          </p>

          {/* Credentials pill */}
          <div className="inline-flex items-center gap-2 text-xs text-ink-faint
                          bg-port-mid/30 border border-port-mid/50 px-3 py-1.5
                          rounded-full mb-10">
            <Shield size={11} />
            Port Harcourt · Zone C · OMT &amp; WACT Terminals
          </div>

          {/* Search bar */}
          <SearchBar onSearch={handleSearch} loading={loading} />
        </section>

        {/* ── Results section ── */}
        <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">

          {/* Loading skeletons */}
          {loading && (
            <div className="space-y-3">
              {[1, 2].map(i => <SkeletonCard key={i} />)}
            </div>
          )}

          {/* Error state */}
          {!loading && error && (
            <ErrorMessage message={error} />
          )}

          {/* No results */}
          {!loading && !error && searched && results.length === 0 && (
            <EmptyState
              message={`No documents found for "${query}"`}
              hint="Check the container number and try again. Partial numbers are supported."
            />
          )}

          {/* Results list */}
          {!loading && !error && results.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs text-ink-faint mb-4">
                {results.length} document{results.length !== 1 ? 's' : ''} found
              </p>

              {results.map(({ document, containers }) => (
                <DocumentResultCard
                  key={document.id}
                  document={document}
                  containers={containers}
                  searchQuery={query}
                  onView={() => openDocument(document, containers)}
                />
              ))}
            </div>
          )}

          {/* Initial state — no search yet — show feature hints */}
          {!searched && !loading && (
            <div className="grid sm:grid-cols-3 gap-4 mt-4">
              {[
                {
                  icon: <FileSearch size={20} className="text-amber-glow" />,
                  title: 'Instant retrieval',
                  desc: 'Any container number → its customs letter in under a second.',
                },
                {
                  icon: <Anchor size={20} className="text-port-sky" />,
                  title: 'All terminals',
                  desc: 'Covers OMT and WACT terminal escort approvals.',
                },
                {
                  icon: <Shield size={20} className="text-emerald-400" />,
                  title: 'Always accurate',
                  desc: 'Documents uploaded directly from original NCS letters.',
                },
              ].map(card => (
                <div
                  key={card.title}
                  className="glass rounded-xl p-5 text-center border border-port-mid/40"
                >
                  <div className="flex justify-center mb-3">{card.icon}</div>
                  <p className="text-ink text-sm font-medium mb-1">{card.title}</p>
                  <p className="text-ink-muted text-xs leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />

      {/* ── Document modal — only renders when a document is selected ── */}
      {activeDocument && (
        <DocumentModal
          document={activeDocument}
          containers={activeContainers}
          searchQuery={query}
          onClose={() => {
            setActiveDocument(null)
            setActiveContainers([])
          }}
        />
      )}
    </div>
  )
}

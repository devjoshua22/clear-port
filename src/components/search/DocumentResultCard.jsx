/**
 * components/search/DocumentResultCard.jsx
 * ------------------------------------------
 * A single search result card. One card = one customs letter that contains
 * the searched container number.
 *
 * Shows:
 * - Reference number and date
 * - Terminal and escort type
 * - The searched container number highlighted in amber
 * - A sample of other container numbers in the same letter
 * - "View Document" button
 *
 * Props:
 * - document     : the customs_documents record
 * - containers   : array of all container numbers in this document
 * - searchQuery  : the container number the user searched for (for highlighting)
 * - onView       : callback when user clicks "View Document"
 */

import { FileText, Calendar, MapPin, Package, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui'

export default function DocumentResultCard({ document, containers, searchQuery, onView }) {

  // Format the letter date nicely
  const formattedDate = document.letter_date
    ? new Date(document.letter_date).toLocaleDateString('en-GB', {
        day: 'numeric', month: 'long', year: 'numeric'
      })
    : 'Date unknown'

  // Separate: the searched container from the rest
  const searchedContainer = searchQuery?.toUpperCase()
  const otherContainers = containers
    .filter(c => c !== searchedContainer)
    .slice(0, 5) // Show at most 5 others — not all 15+

  const remainingCount = Math.max(0, containers.length - 1 - otherContainers.length)

  return (
    <div
      className="glass rounded-xl p-5 cursor-pointer group
                 hover:border-amber-glow/40 hover:shadow-glow
                 transition-all duration-200 animate-fade-up"
      onClick={onView}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && onView()}
      aria-label={`View document ${document.reference_number}`}
    >
      {/* ── Top row: reference + date ── */}
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-port-mid/50 flex items-center justify-center
                          flex-shrink-0 group-hover:bg-amber-glow/10 transition-colors">
            <FileText size={16} className="text-amber-glow" />
          </div>
          <div>
            <p className="font-mono text-sm font-semibold text-ink leading-none">
              {document.reference_number || 'No reference'}
            </p>
            <div className="flex items-center gap-1 mt-1">
              <Calendar size={11} className="text-ink-faint" />
              <p className="text-xs text-ink-muted">{formattedDate}</p>
            </div>
          </div>
        </div>

        {/* File type badge */}
        <Badge variant={document.file_type === 'pdf' ? 'blue' : 'gray'}>
          {document.file_type?.toUpperCase()}
        </Badge>
      </div>

      {/* ── Terminal + escort info ── */}
      <div className="flex flex-wrap items-center gap-3 mb-4 text-xs text-ink-muted">
        {document.terminal && (
          <span className="flex items-center gap-1">
            <MapPin size={11} />
            {document.terminal} Terminal
          </span>
        )}
        {document.escort_type && (
          <span className="flex items-center gap-1">
            <Package size={11} />
            {document.escort_type}
          </span>
        )}
        <span className="text-ink-faint">
          {containers.length} container{containers.length !== 1 ? 's' : ''} in this letter
        </span>
      </div>

      {/* ── Container numbers ── */}
      <div className="flex flex-wrap gap-2">
        {/* The searched container — highlighted in amber */}
        {searchedContainer && containers.includes(searchedContainer) && (
          <span className="inline-flex items-center font-mono text-xs font-semibold
                           bg-amber-glow/20 border border-amber-glow/50 text-amber-glow
                           px-2.5 py-1 rounded-md">
            ✓ {searchedContainer}
          </span>
        )}

        {/* Other containers in this letter */}
        {otherContainers.map(cn => (
          <span key={cn} className="container-chip">{cn}</span>
        ))}

        {/* "And N more" if there are too many to show */}
        {remainingCount > 0 && (
          <span className="text-xs text-ink-faint self-center">
            +{remainingCount} more
          </span>
        )}
      </div>

      {/* ── View button ── */}
      <div className="flex items-center justify-end mt-4 pt-3 border-t border-port-mid/30">
        <span className="flex items-center gap-1 text-xs text-port-blue
                         group-hover:text-amber-glow transition-colors font-medium">
          View Document
          <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
        </span>
      </div>
    </div>
  )
}

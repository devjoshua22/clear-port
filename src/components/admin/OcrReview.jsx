/**
 * components/admin/OcrReview.jsx
 * --------------------------------
 * Shown after a PDF is uploaded and OCR extraction has run.
 * Displays each detected container number as a chip.
 * Admin can:
 *   - Remove a chip (if OCR made a mistake)
 *   - Type additional numbers manually (if OCR missed any)
 *   - See count of detected numbers
 *
 * Props:
 * - detected     : string[] — container numbers found by OCR
 * - confirmed    : string[] — the current confirmed list (controlled by parent)
 * - onChange     : (newList: string[]) => void — called when list changes
 *
 * For junior devs:
 * - "Controlled component" means the parent owns the state (confirmed),
 *   and this component just calls onChange when it needs to update
 * - This pattern makes it easy for the parent (AdminUpload) to read
 *   the final list when the form is submitted
 */

import { useState } from 'react'
import { X, Plus, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { validateContainerNumber, parseContainerInput } from '@/lib/ocr'

export default function OcrReview({ detected, confirmed, onChange }) {
  // The text in the "add manually" input
  const [manualInput, setManualInput] = useState('')

  // Validation error for the manual input
  const [inputError, setInputError] = useState('')

  /**
   * removeChip
   * Removes a container number from the confirmed list.
   */
  function removeChip(cn) {
    onChange(confirmed.filter(c => c !== cn))
  }

  /**
   * addManual
   * Parses the manual input text, validates each number,
   * and adds valid ones that aren't already in the list.
   */
  function addManual() {
    setInputError('')

    const parsed = parseContainerInput(manualInput)

    if (parsed.length === 0) {
      setInputError(
        'No valid container numbers found. ' +
        'Format: 4 letters + 7 digits (e.g. PCIU9191079)'
      )
      return
    }

    // Add parsed numbers, avoiding duplicates
    const existing = new Set(confirmed)
    const toAdd = parsed.filter(cn => !existing.has(cn))

    if (toAdd.length === 0) {
      setInputError('All entered numbers are already in the list.')
      return
    }

    onChange([...confirmed, ...toAdd])
    setManualInput('')
  }

  function handleKeyDown(e) {
    // Allow pressing Enter to add numbers without clicking the button
    if (e.key === 'Enter') {
      e.preventDefault()
      addManual()
    }
  }

  // Were any OCR-detected numbers not confirmed (removed by admin)?
  const removedCount = detected.filter(cn => !confirmed.includes(cn)).length

  return (
    <div className="space-y-4">

      {/* ── OCR result summary ── */}
      <div className={`flex items-start gap-3 rounded-lg px-4 py-3 border text-sm
        ${detected.length > 0
          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
          : 'bg-amber-glow/10 border-amber-glow/30 text-amber-glow'
        }`}>
        {detected.length > 0
          ? <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5" />
          : <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
        }
        <div>
          {detected.length > 0 ? (
            <p>
              OCR detected <strong>{detected.length}</strong> container number
              {detected.length !== 1 ? 's' : ''} automatically.
              Review below and remove any errors, or add missing ones manually.
            </p>
          ) : (
            <p>
              OCR could not detect container numbers automatically.
              This usually means the PDF is a scanned image without a text layer.
              Please type the container numbers manually below.
            </p>
          )}
        </div>
      </div>

      {/* ── Confirmed chips ── */}
      {confirmed.length > 0 && (
        <div>
          <p className="text-xs text-ink-faint uppercase tracking-wider mb-2">
            Confirmed — {confirmed.length} number{confirmed.length !== 1 ? 's' : ''}
            {removedCount > 0 && (
              <span className="text-amber-glow ml-2">({removedCount} removed by you)</span>
            )}
          </p>

          {/* Grid of chips */}
          <div className="flex flex-wrap gap-2">
            {confirmed.map(cn => (
              <span
                key={cn}
                className="inline-flex items-center gap-1.5 font-mono text-xs
                           font-medium bg-port-mid/60 border border-port-steel/40
                           text-amber-glow px-2.5 py-1.5 rounded-md group"
              >
                {cn}
                {/* Remove button */}
                <button
                  type="button"
                  onClick={() => removeChip(cn)}
                  className="text-amber-glow/50 hover:text-red-400 transition-colors ml-0.5"
                  aria-label={`Remove ${cn}`}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Manual input ── */}
      <div>
        <p className="text-xs text-ink-faint uppercase tracking-wider mb-2">
          Add numbers manually
        </p>

        <div className="flex gap-2">
          <input
            type="text"
            value={manualInput}
            onChange={e => {
              setManualInput(e.target.value.toUpperCase())
              setInputError('')
            }}
            onKeyDown={handleKeyDown}
            placeholder="PCIU9191079, FFAU4477308, …"
            className="cp-input flex-1 font-mono text-sm"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={addManual}
            disabled={!manualInput.trim()}
            className="cp-btn px-4 flex-shrink-0"
          >
            <Plus size={16} />
            Add
          </button>
        </div>

        {inputError && (
          <p className="text-red-400 text-xs mt-1.5">{inputError}</p>
        )}

        <p className="text-ink-faint text-xs mt-1.5">
          Separate multiple numbers with commas, spaces, or new lines. Press Enter to add.
        </p>
      </div>

      {/* ── Empty warning ── */}
      {confirmed.length === 0 && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20
                        rounded-lg px-3.5 py-2.5 text-xs text-red-400">
          <AlertTriangle size={13} />
          <p>No container numbers added yet. Add at least one before saving.</p>
        </div>
      )}
    </div>
  )
}

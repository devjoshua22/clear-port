/**
 * lib/download.js
 * ----------------
 * Forces a real file download instead of the browser opening the file in a new tab.
 *
 * WHY THE <a download> ATTRIBUTE ALONE DOESN'T WORK:
 * The `download` attribute on an anchor tag only works when the URL is on the
 * SAME origin as the page. Supabase Storage URLs are on a different domain
 * (e.g. xyz.supabase.co) so the browser ignores the download attribute and
 * just opens the file in a new tab instead.
 *
 * THE FIX — Blob download pattern:
 * 1. Fetch the file using JavaScript (this works cross-origin because we have
 *    a valid signed URL with permission)
 * 2. Read the response as a binary Blob (a blob is just raw file data in memory)
 * 3. Create a temporary local object URL pointing to that blob (same-origin by definition)
 * 4. Create a hidden <a> element with that local URL + the download attribute
 * 5. Programmatically click it — browser sees same-origin URL, honours download attribute
 * 6. Clean up the temporary URL and the hidden element immediately after
 *
 * For junior devs:
 * - URL.createObjectURL() creates a temporary browser-internal URL like blob:// ...
 * - These URLs are same-origin, so `download` attribute always works on them
 * - URL.revokeObjectURL() frees the memory — always call this after you're done
 *
 * @param {string} url       - The signed URL to the file (from Supabase Storage)
 * @param {string} filename  - The filename the user will see in their downloads folder
 * @returns {Promise<void>}
 */
export async function downloadFile(url, filename) {
  // Step 1: Fetch the file content
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`Download failed: ${response.status} ${response.statusText}`)
  }

  // Step 2: Read the response body as a binary Blob
  const blob = await response.blob()

  // Step 3: Create a temporary same-origin URL pointing to the blob
  const objectUrl = URL.createObjectURL(blob)

  // Step 4: Create a hidden anchor element with the download attribute
  const anchor = window.document.createElement('a')
  anchor.href     = objectUrl
  anchor.download = filename || 'document'

  // The element must be in the DOM for Firefox to trigger the download
  anchor.style.display = 'none'
  window.document.body.appendChild(anchor)

  // Step 5: Programmatically click the anchor to trigger the download
  anchor.click()

  // Step 6: Clean up — remove the element and free the blob URL from memory
  window.document.body.removeChild(anchor)
  URL.revokeObjectURL(objectUrl)
}

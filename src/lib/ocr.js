/**
 * lib/ocr.js
 * -----------
 * Utilities for extracting container numbers from PDF text content.
 *
 * HOW IT WORKS:
 * PDF.js can extract raw text from PDFs that have a text layer (most CamScanner
 * exports do). We run that text through a regex that matches the ISO 6346
 * container number format used on all NCS escort letters.
 *
 * ISO 6346 FORMAT:
 *   - 4 uppercase letters  (owner code 3 letters + equipment category 1 letter)
 *   - 7 digits             (serial number 6 digits + check digit 1 digit)
 *   - Example: PCIU9191079, FFAU4477308, CAAU8282830, MSDU1859027
 *
 * LIMITATIONS:
 * - Only works on PDFs with a text layer. Pure image scans (no text layer)
 *   will return an empty array — admin must type numbers manually.
 * - Occasional OCR errors in the text layer may produce false positives.
 *   That's why we always show the results as chips for admin to review.
 *
 * For junior devs:
 * - A regex (regular expression) is a pattern matcher for strings
 * - /g flag means "find ALL matches" not just the first one
 * - [...new Set()] removes duplicates from the array
 */

// The pattern: 4 uppercase letters immediately followed by 7 digits
// We use the global flag (/g) to find ALL matches in the text
const CONTAINER_NUMBER_REGEX = /\b([A-Z]{4}\d{7})\b/g

/**
 * extractContainerNumbers
 * -----------------------
 * Takes a string of text extracted from a PDF and returns all
 * unique container numbers found in that text.
 *
 * @param {string} text - Raw text content from PDF pages
 * @returns {string[]} - Array of unique container numbers, e.g. ['PCIU9191079', 'FFAU4477308']
 */
export function extractContainerNumbers(text) {
  if (!text || typeof text !== 'string') return []

  // Reset the regex lastIndex before running (important when reusing regex with /g flag)
  CONTAINER_NUMBER_REGEX.lastIndex = 0

  const matches = []
  let match

  // .exec() with /g flag advances through the string, finding each match
  while ((match = CONTAINER_NUMBER_REGEX.exec(text)) !== null) {
    matches.push(match[1]) // match[1] is the captured group (the container number)
  }

  // Remove duplicates using Set, then convert back to array
  // A container number might appear twice in the letter (heading + body)
  return [...new Set(matches)]
}

/**
 * extractTextFromPdfPage
 * -----------------------
 * Uses PDF.js to get the text content from a single PDF page.
 * Returns a plain string of all text on that page.
 *
 * @param {PDFPageProxy} page - A PDF.js page object
 * @returns {Promise<string>} - The text content of the page
 */
export async function extractTextFromPdfPage(page) {
  // getTextContent() returns an object with an `items` array
  // Each item has a `str` property with the text fragment
  const textContent = await page.getTextContent()

  // Join all text fragments with a space between them
  return textContent.items
    .map(item => item.str)
    .join(' ')
}

/**
 * extractContainerNumbersFromPdf
 * --------------------------------
 * The main function called during upload.
 * Takes a PDF.js document object, extracts text from ALL pages,
 * and returns unique container numbers found across the entire document.
 *
 * @param {PDFDocumentProxy} pdfDoc - PDF.js document object
 * @returns {Promise<string[]>} - All unique container numbers in the document
 */
export async function extractContainerNumbersFromPdf(pdfDoc) {
  const allText = []

  // Iterate through every page
  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum)
    const pageText = await extractTextFromPdfPage(page)
    allText.push(pageText)
  }

  // Combine all pages into one string, then extract
  return extractContainerNumbers(allText.join(' '))
}

/**
 * validateContainerNumber
 * -----------------------
 * Returns true if a string is a valid ISO 6346 container number.
 * Used to validate manually-typed container numbers before saving.
 *
 * @param {string} num - The container number to validate
 * @returns {boolean}
 */
export function validateContainerNumber(num) {
  if (!num || typeof num !== 'string') return false
  // Must be exactly 11 characters: 4 letters + 7 digits
  return /^[A-Z]{4}\d{7}$/.test(num.trim().toUpperCase())
}

/**
 * parseContainerInput
 * --------------------
 * Parses a comma/space/newline-separated string of container numbers
 * into a clean validated array. Used when admin pastes a bulk list.
 *
 * Example input:  "PCIU9191079, FFAU4477308,CAAU8282830 MSDU1859027"
 * Example output: ['PCIU9191079', 'FFAU4477308', 'CAAU8282830', 'MSDU1859027']
 *
 * Invalid numbers are silently filtered out.
 *
 * @param {string} input - Raw input string from the admin
 * @returns {string[]} - Array of valid, unique, uppercased container numbers
 */
export function parseContainerInput(input) {
  if (!input || typeof input !== 'string') return []

  // Split on commas, spaces, newlines, tabs — any common separator
  const parts = input.split(/[\s,;]+/)

  return [...new Set(
    parts
      .map(p => p.trim().toUpperCase())
      .filter(p => validateContainerNumber(p))
  )]
}

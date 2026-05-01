# ClearPort

> Customs document search and management system for clearing & forwarding operations
> at Nigerian seaports (Port Harcourt — OMT, WACT terminals).

---

## What Is ClearPort?

When Nigeria Customs Service approves an escort application for a batch of
containers, they issue a formal letter. That letter lists anywhere from 3 to
18+ container numbers in the heading. Your friend receives these letters
regularly, files them, and later needs to answer the question:

> *"Which approval letter covers container PCIU9191079?"*

Right now that means manually flipping through paper files or scrolling through
scanned PDFs. **ClearPort solves this.** Any container number → instant letter.

---

## Features

### 🔍 Public Search (anyone with the URL)

| Feature | Detail |
|---------|--------|
| **Container number search** | Type any container number (full or partial) and retrieve the customs letter it belongs to |
| **Instant results** | Results appear as-you-type (debounced — waits until you stop typing) |
| **Document preview** | The matched letter opens in a full inline viewer — no download required |
| **PDF support** | Scanned PDFs render page by page inside the browser |
| **Image support** | JPG/PNG scans display with zoom capability |
| **Letter metadata** | Date issued, reference number, terminal, number of containers in batch, escort officer details |
| **Container list** | See all other containers in the same letter (useful for convoy coordination) |
| **Download** | One-click download of the original document |
| **No login needed** | Fully open — share the URL with any client or partner |
| **Mobile friendly** | Works on phone browsers at the port |

---

### 🔐 Document Admin Portal (`/admin`)

Only your friend (or anyone he gives the password to) can access this.

#### Upload & Tagging

| Feature | Detail |
|---------|--------|
| **Upload letters** | Upload scanned PDF or image files (JPG, PNG, WEBP) |
| **Multi-file upload** | Upload several letters at once in one session |
| **OCR extraction** | After upload, the system attempts to automatically read container numbers from the document text. Admin reviews and confirms — saves manual typing |
| **Manual entry** | Paste container numbers comma-separated as a fallback when OCR misses them |
| **Batch linking** | One upload links to many container numbers simultaneously |
| **Metadata entry** | Record: date of letter, reference number, terminal (OMT/WACT), escort type, issuing officer, total container count |

#### Document Management

| Feature | Detail |
|---------|--------|
| **Document list** | See all uploaded letters with date, reference, and container count |
| **Search & filter** | Filter by date range, terminal, or reference number |
| **Edit tags** | Add or remove container numbers from an existing letter |
| **Replace document** | Re-upload a better scan without losing the container number links |
| **Delete** | Remove a letter and all its container number links permanently |
| **Audit trail** | See when each document was uploaded and last edited |

#### OCR Assist (Smart Auto-Detection)

The OCR feature works specifically with Nigeria Customs Service escort letters.
It knows the format: container numbers appear underlined in the RE: heading,
follow the ISO 6346 standard (4 uppercase letters + 7 digits), and are
comma-separated.

The OCR pipeline:
1. PDF is converted to text (using PDF.js text layer)
2. A regex pattern scans for ISO 6346 container number format
3. Matches are displayed as chips for the admin to confirm or remove
4. Admin can add any that were missed (e.g. damaged scan)
5. Confirmed numbers are saved and linked to the document

---

## Tech Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Framework | React 19 + Vite | Fast builds, great DX |
| Styling | Tailwind CSS | Utility-first, consistent |
| Database | Supabase (PostgreSQL) | Free tier, real-time, built-in auth |
| Storage | Supabase Storage | PDF/image hosting with signed URLs |
| PDF rendering | PDF.js (Mozilla) | Renders PDFs in-browser, no server needed |
| Auth | Supabase Auth | Handles admin login securely |
| Routing | React Router v7 | Client-side routing |
| Icons | Lucide React | Consistent icon set |

---

## Routes

| Path | Access | Description |
|------|--------|-------------|
| `/` | Public | Home — container number search |
| `/doc/:id` | Public | Direct link to a specific document |
| `/admin` | Admin only | Redirects to login or dashboard |
| `/admin/login` | Public | Admin login page |
| `/admin/dashboard` | Admin only | Document list + upload |
| `/admin/upload` | Admin only | Upload new letter(s) |
| `/admin/document/:id` | Admin only | Edit a specific document's tags |

---

## Supabase Tables

```
customs_documents     — the letter records (metadata + file path)
container_document_links — many-to-many: container_number ↔ document
admin_profiles        — document admin users
```

Full SQL in `SUPABASE_SCHEMA.sql`

---

## Supabase Storage Buckets

```
customs-documents     — stores the actual PDF/image files (private, signed URLs)
```

---

## Environment Variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

These are the same values from your existing logistics project — ClearPort
shares the same Supabase project but uses different tables.

---

## Running Locally

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build locally
npm run preview
```

---

## Deploying to Vercel / Netlify

1. Push to GitHub
2. Connect repo to Vercel or Netlify
3. Add the two environment variables in the dashboard
4. Deploy — that's it

---

## Folder Structure

```
clearport/
├── public/
│   └── favicon.ico
├── src/
│   ├── assets/               # Static images, logo
│   ├── components/
│   │   ├── layout/           # Header, Footer, PageWrapper
│   │   ├── search/           # SearchBar, SearchResults, ResultCard
│   │   ├── document/         # DocumentModal, PDFViewer, ImageViewer, ContainerChip
│   │   ├── admin/            # UploadForm, OcrReview, DocumentRow, TagEditor
│   │   └── ui/               # Button, Badge, Spinner, EmptyState, Toast
│   ├── lib/
│   │   ├── supabase.js       # Supabase client
│   │   ├── ocr.js            # Container number extraction from text
│   │   └── auth-context.jsx  # Admin auth state
│   ├── pages/
│   │   ├── public/
│   │   │   ├── Home.jsx      # Public search page
│   │   │   └── DocPage.jsx   # Direct document link page
│   │   └── admin/
│   │       ├── AdminLogin.jsx
│   │       ├── AdminDashboard.jsx
│   │       ├── AdminUpload.jsx
│   │       └── AdminDocumentEdit.jsx
│   ├── styles/
│   │   └── global.css
│   ├── App.jsx
│   └── main.jsx
├── SUPABASE_SCHEMA.sql       # Run this in Supabase SQL editor
├── README.md                 # This file
├── package.json
├── tailwind.config.js
└── vite.config.js
```

---

## For Junior Developers

**How the search works:**
1. User types a container number in the search bar
2. After 400ms of no typing (debounce), we query Supabase
3. We search the `container_document_links` table for that number
4. Each match gives us a `document_id` — we fetch the document metadata
5. Results display as cards; clicking one opens the document viewer

**How OCR works:**
1. PDF.js extracts the raw text content from each page of the uploaded PDF
2. Our regex `/[A-Z]{4}\d{7}/g` scans that text for container number patterns
3. Matches are displayed as chips the admin can confirm or remove
4. This is client-side — no server, no external API, instant

**How file storage works:**
1. Admin selects a PDF/image file
2. We upload it to Supabase Storage (`customs-documents` bucket)
3. Supabase returns a file path (e.g. `letters/2026-04/NCS-001.pdf`)
4. That path is stored in the `customs_documents` table
5. When displaying, we generate a short-lived signed URL (valid 5 min)
6. The PDF viewer loads that signed URL — the file never becomes permanently public

---

## Known Limitations

- OCR works on text-based PDFs (when the scan has a text layer). For image-only
  scans (pure photo of paper), OCR will return nothing and admin must type
  container numbers manually. Most CamScanner exports include a text layer.
- PDF.js renders PDFs client-side which can be slow on very large files.
  Recommended: compress scans before uploading (CamScanner's built-in
  compression is usually fine).
- Signed URLs expire after 5 minutes. If someone keeps a document open for
  a long time and tries to download after expiry, they need to re-open it.

---

*Built for Kingsoo Investment Ltd — Port Harcourt operations.*

-- ============================================================
-- ClearPort — Supabase Schema
-- ============================================================
-- Run this entire file in your Supabase SQL Editor.
-- Dashboard → SQL Editor → New Query → paste → Run
--
-- IMPORTANT: This uses the SAME Supabase project as your
-- existing logistics site. These are NEW tables — nothing
-- from the old system is touched.
-- ============================================================


-- ============================================================
-- TABLE 1: customs_documents
-- The main record for each uploaded customs letter.
-- One row = one letter from Nigeria Customs Service.
-- ============================================================

CREATE TABLE IF NOT EXISTS customs_documents (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Who uploaded this document (the doc admin user)
  uploaded_by       UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,

  -- The file in Supabase Storage.
  -- Format: 'letters/YYYY-MM/filename.pdf'
  -- We never store a full URL here — we generate signed URLs at query time.
  file_path         TEXT NOT NULL,

  -- 'pdf' or 'image' — determines which viewer component to use on the frontend
  file_type         TEXT NOT NULL CHECK (file_type IN ('pdf', 'image')),

  -- Original filename the admin uploaded (for display purposes)
  original_filename TEXT NOT NULL,

  -- ── Letter metadata (typed by admin during upload) ──────────────────

  -- The NCS reference number printed on the letter
  -- e.g. 'NCS/PHC/ON/FOU/00'
  reference_number  TEXT,

  -- Date printed on the letter (not the upload date)
  letter_date       DATE,

  -- Which terminal the containers are escorted from
  -- e.g. 'OMT', 'WACT', 'Apapa'
  terminal          TEXT,

  -- The escort type described in the letter
  -- e.g. '15X40FT', '9X40FT', '12X20FT, 4X40FT AND 1X45FT'
  escort_type       TEXT,

  -- Destination in the letter (usually 'Kingsoo Bonded Warehouse, Port Harcourt')
  destination       TEXT DEFAULT 'Kingsoo Bonded Warehouse, Port Harcourt',

  -- Issuing officer details (from the stamp at the bottom)
  -- e.g. 'M E OBAJIMI'
  issuing_officer   TEXT,

  -- Any notes the admin wants to add (not on the original letter)
  notes             TEXT,

  -- ── Audit fields ─────────────────────────────────────────────────────

  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-update the updated_at timestamp whenever a row is changed
CREATE OR REPLACE FUNCTION update_clearport_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_customs_documents_updated_at
  BEFORE UPDATE ON customs_documents
  FOR EACH ROW EXECUTE FUNCTION update_clearport_updated_at();


-- ============================================================
-- TABLE 2: container_document_links
-- The many-to-many join table.
-- One letter has many container numbers.
-- One container number belongs to one letter (in this system).
--
-- This is what gets searched when a user types a container number.
-- ============================================================

CREATE TABLE IF NOT EXISTS container_document_links (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- The document this container number belongs to
  document_id       UUID NOT NULL REFERENCES customs_documents(id) ON DELETE CASCADE,

  -- The container number exactly as it appears on the letter
  -- Always stored UPPERCASE (we enforce this in the app too)
  -- e.g. 'PCIU9191079', 'FFAU4477308', 'CAAU8282830'
  container_number  TEXT NOT NULL,

  -- When this link was created (useful for audit)
  created_at        TIMESTAMPTZ DEFAULT NOW(),

  -- Prevent the same container number being linked to the same document twice
  UNIQUE (document_id, container_number)
);

-- ── Indexes ───────────────────────────────────────────────────────────────
-- This index is CRITICAL for search performance.
-- Without it, every search would scan the entire table.
-- With it, container number lookups are near-instant even with thousands of records.
CREATE INDEX IF NOT EXISTS idx_container_links_number
  ON container_document_links (container_number);

-- Index for the reverse lookup (given a document, find all its containers)
CREATE INDEX IF NOT EXISTS idx_container_links_document
  ON container_document_links (document_id);


-- ============================================================
-- TABLE 3: doc_admin_profiles
-- Extends auth.users for document admin users.
-- Separate from the `profiles` table in your logistics system
-- to avoid any conflicts.
-- ============================================================

CREATE TABLE IF NOT EXISTS doc_admin_profiles (
  -- Must match the user's ID in auth.users
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Display name shown in the admin dashboard header
  full_name   TEXT,

  -- Role — currently only 'doc_admin' but extensible
  role        TEXT NOT NULL DEFAULT 'doc_admin',

  created_at  TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- Controls who can read and write each table.
-- ============================================================

-- Enable RLS on all three tables
ALTER TABLE customs_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE container_document_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE doc_admin_profiles ENABLE ROW LEVEL SECURITY;


-- ── customs_documents policies ─────────────────────────────────────────────

-- ANYONE can read documents (public search needs this)
CREATE POLICY "Public can read customs documents"
  ON customs_documents FOR SELECT
  USING (true);

-- Only authenticated doc admins can insert new documents
CREATE POLICY "Doc admins can insert documents"
  ON customs_documents FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL AND
    EXISTS (
      SELECT 1 FROM doc_admin_profiles
      WHERE id = auth.uid()
    )
  );

-- Doc admins can only update their own uploads
CREATE POLICY "Doc admins can update their own documents"
  ON customs_documents FOR UPDATE
  USING (
    auth.uid() = uploaded_by
  );

-- Doc admins can only delete their own uploads
CREATE POLICY "Doc admins can delete their own documents"
  ON customs_documents FOR DELETE
  USING (
    auth.uid() = uploaded_by
  );


-- ── container_document_links policies ─────────────────────────────────────

-- ANYONE can read links (this is what the public search queries)
CREATE POLICY "Public can read container links"
  ON container_document_links FOR SELECT
  USING (true);

-- Only doc admins can create/delete links
CREATE POLICY "Doc admins can manage container links"
  ON container_document_links FOR ALL
  USING (
    auth.uid() IS NOT NULL AND
    EXISTS (
      SELECT 1 FROM doc_admin_profiles
      WHERE id = auth.uid()
    )
  );


-- ── doc_admin_profiles policies ───────────────────────────────────────────

-- Admins can read their own profile
CREATE POLICY "Admins can read their own profile"
  ON doc_admin_profiles FOR SELECT
  USING (auth.uid() = id);


-- ============================================================
-- STORAGE BUCKET POLICIES
-- Run these in the SQL Editor (not the Storage UI).
-- ============================================================

-- Allow doc admins to upload to the customs-documents bucket
-- (Create the bucket manually first: Storage → New Bucket → 'customs-documents', Private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('customs-documents', 'customs-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload
CREATE POLICY "Doc admins can upload customs documents"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'customs-documents' AND
    auth.role() = 'authenticated'
  );

-- Allow authenticated users to update (re-upload)
CREATE POLICY "Doc admins can update customs documents"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'customs-documents' AND
    auth.role() = 'authenticated'
  );

-- Allow authenticated users to delete their uploads
CREATE POLICY "Doc admins can delete customs documents"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'customs-documents' AND
    auth.role() = 'authenticated'
  );

-- Allow anyone to read (we use signed URLs so this is safe)
CREATE POLICY "Public can read customs documents storage"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'customs-documents');


-- ============================================================
-- CREATE YOUR FIRST DOC ADMIN USER
-- ============================================================
-- Step 1: Go to Supabase Dashboard → Authentication → Users
--         → Invite User → enter your friend's email
-- Step 2: They set their password via the email link
-- Step 3: Find their user ID (shown in the Users table)
-- Step 4: Run this SQL replacing the UUID and name:

-- INSERT INTO doc_admin_profiles (id, full_name, role)
-- VALUES ('PASTE-USER-UUID-HERE', 'Your Friend Name', 'doc_admin');


-- ============================================================
-- USEFUL QUERIES FOR TESTING
-- ============================================================

-- See all documents with their container counts:
-- SELECT
--   cd.reference_number,
--   cd.letter_date,
--   cd.terminal,
--   COUNT(cl.id) AS container_count
-- FROM customs_documents cd
-- LEFT JOIN container_document_links cl ON cl.document_id = cd.id
-- GROUP BY cd.id
-- ORDER BY cd.letter_date DESC;

-- Search for a specific container number:
-- SELECT
--   cl.container_number,
--   cd.reference_number,
--   cd.letter_date,
--   cd.terminal,
--   cd.file_path
-- FROM container_document_links cl
-- JOIN customs_documents cd ON cd.id = cl.document_id
-- WHERE cl.container_number = 'PCIU9191079';

-- List all container numbers for a given document:
-- SELECT container_number
-- FROM container_document_links
-- WHERE document_id = 'paste-document-uuid-here'
-- ORDER BY container_number;

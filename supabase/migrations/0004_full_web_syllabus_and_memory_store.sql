-- ==============================================================================
-- Migration: 0004_full_web_syllabus_and_memory_store.sql
-- Description: Adds syllabus_key, content_hash, last_web_verified_at, and complete_payload
--              to syllabus_catalog for instantaneous full-curriculum hydration.
-- ==============================================================================

ALTER TABLE public.syllabus_catalog
  ADD COLUMN IF NOT EXISTS syllabus_key TEXT,
  ADD COLUMN IF NOT EXISTS content_hash TEXT,
  ADD COLUMN IF NOT EXISTS last_web_verified_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS complete_payload JSONB DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_syllabus_catalog_key
  ON public.syllabus_catalog(syllabus_key);

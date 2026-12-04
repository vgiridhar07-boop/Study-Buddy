-- ==============================================================================
-- Migration: 0002_unified_vault_and_curricula_update.sql
-- Description: Master PostgreSQL + pgvector schema update for User Profiles,
--              Curricula Catalog, Study Roadmaps, Unified Vault, and PYQ Vector Store.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USER PROFILES
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'Student',
  email TEXT NOT NULL,
  class_grade INTEGER NOT NULL DEFAULT 10 CHECK (class_grade BETWEEN 1 AND 12),
  board TEXT NOT NULL DEFAULT 'State Board' CHECK (board IN ('CBSE', 'ICSE', 'State Board')),
  state TEXT NOT NULL DEFAULT 'Andhra Pradesh',
  target_subjects TEXT[] NOT NULL DEFAULT '{"Physics","Mathematics","Chemistry","Biology"}',
  active_subject TEXT NOT NULL DEFAULT 'Physics',
  preferred_language TEXT NOT NULL DEFAULT 'English',
  study_horizon_days INTEGER NOT NULL DEFAULT 60 CHECK (study_horizon_days IN (30, 60, 90)),
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  syllabus_revision_alert JSONB DEFAULT NULL,
  last_syllabus_check_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure updated columns exist if table was already created
ALTER TABLE public.user_profiles 
  ADD COLUMN IF NOT EXISTS active_subject TEXT NOT NULL DEFAULT 'Physics',
  ALTER COLUMN full_name SET DEFAULT 'Student',
  ALTER COLUMN class_grade SET DEFAULT 10,
  ALTER COLUMN board SET DEFAULT 'State Board',
  ALTER COLUMN state SET DEFAULT 'Andhra Pradesh',
  ALTER COLUMN study_horizon_days SET DEFAULT 60,
  ALTER COLUMN academic_year SET DEFAULT '2026-2027';

-- 2. CURRICULA, OFFICIAL TEXTBOOKS & GOVERNMENT GUIDES CATALOG
CREATE TABLE IF NOT EXISTS public.curricula (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board TEXT NOT NULL CHECK (board IN ('CBSE', 'ICSE', 'State Board')),
  class_grade INTEGER NOT NULL CHECK (class_grade BETWEEN 1 AND 12),
  state TEXT NOT NULL,
  subject TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  board_authority_name TEXT NOT NULL DEFAULT 'State SCERT / Board',
  syllabus_hash TEXT NOT NULL,
  syllabus_json JSONB NOT NULL,
  official_textbooks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  official_guides_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_urls TEXT[] NOT NULL DEFAULT '{}',
  is_preloaded BOOLEAN NOT NULL DEFAULT TRUE,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (board, class_grade, state, subject, academic_year)
);

ALTER TABLE public.curricula
  ADD COLUMN IF NOT EXISTS board_authority_name TEXT NOT NULL DEFAULT 'State SCERT / Board',
  ADD COLUMN IF NOT EXISTS official_textbooks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS official_guides_json JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 3. DAILY STUDY ROADMAPS
CREATE TABLE IF NOT EXISTS public.study_roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  curriculum_id UUID NOT NULL REFERENCES public.curricula(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  day_number INTEGER NOT NULL CHECK (day_number BETWEEN 1 AND 90),
  scheduled_date DATE NOT NULL,
  unit_title TEXT NOT NULL,
  chapter_number INTEGER NOT NULL,
  chapter_title TEXT NOT NULL,
  micro_topics TEXT[] NOT NULL,
  learning_objectives TEXT[] NOT NULL,
  youtube_videos JSONB NOT NULL DEFAULT '[]'::jsonb,
  vault_note_id UUID DEFAULT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ DEFAULT NULL,
  needs_review_from_diff BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (user_id, subject, day_number)
);

-- 4. UNIFIED MULTIMEDIA VAULT (USER NOTES, WEB NOTES, PHOTOS/OCR, GOVT GUIDES, TEXTBOOKS, QA)
CREATE TABLE IF NOT EXISTS public.vault_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  state TEXT NOT NULL DEFAULT 'Andhra Pradesh',
  board TEXT NOT NULL DEFAULT 'State Board',
  class_grade INTEGER NOT NULL DEFAULT 10,
  subject TEXT NOT NULL,
  chapter_number INTEGER NOT NULL DEFAULT 1,
  chapter_title TEXT NOT NULL DEFAULT 'General',
  sub_topic TEXT,
  category TEXT NOT NULL CHECK (category IN (
    'detailed_notes',
    'user_custom_notes',
    'handwritten_photos',
    'web_searched_notes',
    'govt_study_guides',
    'textbook_pdfs',
    'prebuilt_qa',
    'question_banks',
    'flashcards',
    'cheat_sheets'
  )),
  mark_tier INTEGER CHECK (mark_tier IN (1, 2, 4, 8) OR mark_tier IS NULL),
  title TEXT NOT NULL,
  content_markdown TEXT,
  extracted_ocr_text TEXT,
  ai_generated_lesson_markdown TEXT,
  ai_accuracy_audit JSONB DEFAULT NULL,
  structured_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_urls TEXT[] NOT NULL DEFAULT '{}',
  translations_cache JSONB NOT NULL DEFAULT '{}'::jsonb,
  pdf_storage_path TEXT DEFAULT NULL,
  pdf_public_url TEXT DEFAULT NULL,
  file_storage_path TEXT DEFAULT NULL,
  file_public_url TEXT DEFAULT NULL,
  file_mime_type TEXT DEFAULT NULL,
  embedding VECTOR(768),
  is_bookmarked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Alter table to ensure any existing vault_items gets all columns and updated check constraint
ALTER TABLE public.vault_items
  ADD COLUMN IF NOT EXISTS state TEXT NOT NULL DEFAULT 'Andhra Pradesh',
  ADD COLUMN IF NOT EXISTS board TEXT NOT NULL DEFAULT 'State Board',
  ADD COLUMN IF NOT EXISTS class_grade INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS extracted_ocr_text TEXT,
  ADD COLUMN IF NOT EXISTS ai_generated_lesson_markdown TEXT,
  ADD COLUMN IF NOT EXISTS ai_accuracy_audit JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS source_urls TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS file_storage_path TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS file_public_url TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS file_mime_type TEXT DEFAULT NULL;

-- 5. PREVIOUS YEAR QUESTIONS (PYQ) VECTOR STORE
CREATE TABLE IF NOT EXISTS public.pyq_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board TEXT NOT NULL,
  class_grade INTEGER NOT NULL,
  state TEXT NOT NULL,
  subject TEXT NOT NULL,
  exam_year INTEGER NOT NULL,
  chapter_title TEXT NOT NULL,
  question_text TEXT NOT NULL,
  official_solution TEXT,
  mark_weightage INTEGER NOT NULL CHECK (mark_weightage IN (1, 2, 4, 8)),
  question_style TEXT NOT NULL,
  frequency_score INTEGER NOT NULL DEFAULT 1,
  embedding VECTOR(768) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. EXAM & QUIZ ATTEMPTS
CREATE TABLE IF NOT EXISTS public.exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  week_number INTEGER NOT NULL,
  total_marks INTEGER NOT NULL,
  scored_marks NUMERIC(5,2) NOT NULL,
  tier_breakdown JSONB NOT NULL,
  ai_feedback_summary TEXT NOT NULL,
  question_responses JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- HNSW INDEXES
CREATE INDEX IF NOT EXISTS idx_pyq_embeddings_hnsw ON public.pyq_embeddings USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_vault_items_hnsw ON public.vault_items USING hnsw (embedding vector_cosine_ops);

-- RPC 1: MATCH VAULT CONTEXT (SEARCHES ACROSS AI NOTES, WEB NOTES, GOVT GUIDES & USER'S OWN NOTES/PHOTOS)
CREATE OR REPLACE FUNCTION public.match_vault_context(
  query_embedding VECTOR(768),
  target_user_id UUID,
  filter_subject TEXT DEFAULT NULL,
  match_threshold FLOAT DEFAULT 0.50,
  match_count INT DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  category TEXT,
  title TEXT,
  chapter_title TEXT,
  content_markdown TEXT,
  extracted_ocr_text TEXT,
  ai_generated_lesson_markdown TEXT,
  source_urls TEXT[],
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$ 
BEGIN 
  RETURN QUERY 
  SELECT 
    v.id, 
    v.category, 
    v.title, 
    v.chapter_title, 
    v.content_markdown, 
    v.extracted_ocr_text, 
    v.ai_generated_lesson_markdown, 
    v.source_urls, 
    1 - (v.embedding <=> query_embedding) AS similarity 
  FROM public.vault_items v 
  WHERE v.user_id = target_user_id 
    AND v.embedding IS NOT NULL 
    AND (filter_subject IS NULL OR v.subject = filter_subject) 
    AND 1 - (v.embedding <=> query_embedding) > match_threshold 
  ORDER BY v.embedding <=> query_embedding 
  LIMIT match_count; 
END; 
$$;

-- RPC 2: MATCH PYQ EMBEDDINGS
CREATE OR REPLACE FUNCTION public.match_pyq_embeddings(
  query_embedding VECTOR(768),
  match_board TEXT,
  match_class INTEGER,
  match_subject TEXT,
  filter_marks INTEGER DEFAULT NULL,
  match_threshold FLOAT DEFAULT 0.58,
  match_count INT DEFAULT 12
)
RETURNS TABLE (
  id UUID,
  exam_year INTEGER,
  chapter_title TEXT,
  question_text TEXT,
  official_solution TEXT,
  mark_weightage INTEGER,
  question_style TEXT,
  frequency_score INTEGER,
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$ 
BEGIN 
  RETURN QUERY 
  SELECT 
    p.id, 
    p.exam_year, 
    p.chapter_title, 
    p.question_text, 
    p.official_solution, 
    p.mark_weightage, 
    p.question_style, 
    p.frequency_score, 
    1 - (p.embedding <=> query_embedding) AS similarity 
  FROM public.pyq_embeddings p 
  WHERE p.board = match_board 
    AND p.class_grade = match_class 
    AND p.subject = match_subject 
    AND (filter_marks IS NULL OR p.mark_weightage = filter_marks) 
    AND 1 - (p.embedding <=> query_embedding) > match_threshold 
  ORDER BY p.embedding <=> query_embedding 
  LIMIT match_count; 
END; 
$$;

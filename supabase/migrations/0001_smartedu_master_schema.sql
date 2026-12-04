-- SmartEdu Master PostgreSQL + pgvector Migration Schema
-- Version: 0001
-- Author: SmartEdu Architectural Core

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. UTILITY FUNCTION: UPDATED_AT TRIGGER
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. TABLE: USER PROFILES
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  class_grade INTEGER NOT NULL CHECK (class_grade BETWEEN 1 AND 12),
  board TEXT NOT NULL CHECK (board IN ('CBSE', 'ICSE', 'State Board')),
  state TEXT NOT NULL,
  target_subjects TEXT[] NOT NULL DEFAULT '{}',
  preferred_language TEXT NOT NULL DEFAULT 'English',
  study_horizon_days INTEGER NOT NULL CHECK (study_horizon_days IN (30, 60, 90)),
  academic_year TEXT NOT NULL,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  syllabus_revision_alert JSONB DEFAULT NULL,
  last_syllabus_check_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_user_profiles_updated_at
BEFORE UPDATE ON public.user_profiles
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- 4. TABLE: CURRICULA
CREATE TABLE IF NOT EXISTS public.curricula (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board TEXT NOT NULL CHECK (board IN ('CBSE', 'ICSE', 'State Board')),
  class_grade INTEGER NOT NULL CHECK (class_grade BETWEEN 1 AND 12),
  state TEXT NOT NULL,
  subject TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  syllabus_hash TEXT NOT NULL,
  syllabus_json JSONB NOT NULL,
  source_urls TEXT[] NOT NULL DEFAULT '{}',
  is_preloaded BOOLEAN NOT NULL DEFAULT TRUE,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_curricula_board_grade_state_subject_year UNIQUE (board, class_grade, state, subject, academic_year)
);

CREATE TRIGGER set_curricula_updated_at
BEFORE UPDATE ON public.curricula
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- 5. TABLE: STUDY ROADMAPS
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
  CONSTRAINT uq_study_roadmaps_user_subject_day UNIQUE (user_id, subject, day_number)
);

CREATE INDEX IF NOT EXISTS idx_study_roadmaps_user_subject 
  ON public.study_roadmaps(user_id, subject);

CREATE INDEX IF NOT EXISTS idx_study_roadmaps_scheduled_date 
  ON public.study_roadmaps(scheduled_date);

-- 6. TABLE: PYQ EMBEDDINGS (Previous Year Question Bank)
CREATE TABLE IF NOT EXISTS public.pyq_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board TEXT NOT NULL CHECK (board IN ('CBSE', 'ICSE', 'State Board')),
  class_grade INTEGER NOT NULL CHECK (class_grade BETWEEN 1 AND 12),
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

CREATE INDEX IF NOT EXISTS idx_pyq_embeddings_filter 
  ON public.pyq_embeddings(board, class_grade, subject, mark_weightage);

CREATE INDEX IF NOT EXISTS idx_pyq_embeddings_hnsw 
  ON public.pyq_embeddings 
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- 7. TABLE: VAULT ITEMS
CREATE TABLE IF NOT EXISTS public.vault_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  chapter_number INTEGER NOT NULL,
  chapter_title TEXT NOT NULL,
  sub_topic TEXT,
  category TEXT NOT NULL CHECK (category IN (
    'detailed_notes', 
    'prebuilt_qa', 
    'question_banks', 
    'textbook_pdfs', 
    'flashcards', 
    'cheat_sheets'
  )),
  mark_tier INTEGER CHECK (mark_tier IN (1, 2, 4, 8) OR mark_tier IS NULL),
  title TEXT NOT NULL,
  content_markdown TEXT,
  structured_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  translations_cache JSONB NOT NULL DEFAULT '{}'::jsonb,
  pdf_storage_path TEXT DEFAULT NULL,
  pdf_public_url TEXT DEFAULT NULL,
  embedding VECTOR(768),
  is_bookmarked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_vault_items_updated_at
BEFORE UPDATE ON public.vault_items
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_vault_items_user_category 
  ON public.vault_items(user_id, category);

CREATE INDEX IF NOT EXISTS idx_vault_items_user_subject 
  ON public.vault_items(user_id, subject);

CREATE INDEX IF NOT EXISTS idx_vault_items_hnsw 
  ON public.vault_items 
  USING hnsw (embedding vector_cosine_ops)
  WHERE embedding IS NOT NULL
  WITH (m = 16, ef_construction = 64);

-- 8. TABLE: EXAM ATTEMPTS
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

CREATE INDEX IF NOT EXISTS idx_exam_attempts_user_subject 
  ON public.exam_attempts(user_id, subject);

-- 9. VECTOR SEARCH RPC FUNCTIONS

-- 9.1 match_pyq_embeddings
CREATE OR REPLACE FUNCTION public.match_pyq_embeddings(
  query_embedding VECTOR(768),
  match_board TEXT,
  match_class INTEGER,
  match_subject TEXT,
  filter_marks INTEGER DEFAULT NULL,
  match_threshold FLOAT DEFAULT 0.65,
  match_count INT DEFAULT 12
)
RETURNS TABLE (
  id UUID,
  board TEXT,
  class_grade INTEGER,
  state TEXT,
  subject TEXT,
  exam_year INTEGER,
  chapter_title TEXT,
  question_text TEXT,
  official_solution TEXT,
  mark_weightage INTEGER,
  question_style TEXT,
  frequency_score INTEGER,
  similarity FLOAT,
  metadata JSONB
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.board,
    p.class_grade,
    p.state,
    p.subject,
    p.exam_year,
    p.chapter_title,
    p.question_text,
    p.official_solution,
    p.mark_weightage,
    p.question_style,
    p.frequency_score,
    1 - (p.embedding <=> query_embedding) AS similarity,
    p.metadata
  FROM public.pyq_embeddings p
  WHERE p.board = match_board
    AND p.class_grade = match_class
    AND p.subject = match_subject
    AND (filter_marks IS NULL OR p.mark_weightage = filter_marks)
    AND (1 - (p.embedding <=> query_embedding)) >= match_threshold
  ORDER BY p.embedding <=> query_embedding ASC
  LIMIT match_count;
END;
$$;

-- 9.2 match_vault_context
CREATE OR REPLACE FUNCTION public.match_vault_context(
  query_embedding VECTOR(768),
  target_user_id UUID,
  filter_subject TEXT DEFAULT NULL,
  match_threshold FLOAT DEFAULT 0.60,
  match_count INT DEFAULT 8
)
RETURNS TABLE (
  id UUID,
  subject TEXT,
  chapter_number INTEGER,
  chapter_title TEXT,
  sub_topic TEXT,
  category TEXT,
  mark_tier INTEGER,
  title TEXT,
  content_markdown TEXT,
  similarity FLOAT
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
  RETURN QUERY
  SELECT
    v.id,
    v.subject,
    v.chapter_number,
    v.chapter_title,
    v.sub_topic,
    v.category,
    v.mark_tier,
    v.title,
    v.content_markdown,
    1 - (v.embedding <=> query_embedding) AS similarity
  FROM public.vault_items v
  WHERE v.user_id = target_user_id
    AND v.embedding IS NOT NULL
    AND (filter_subject IS NULL OR v.subject = filter_subject)
    AND (1 - (v.embedding <=> query_embedding)) >= match_threshold
  ORDER BY v.embedding <=> query_embedding ASC
  LIMIT match_count;
END;
$$;

-- 10. ROW LEVEL SECURITY (RLS) POLICIES

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curricula ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pyq_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vault_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

-- 10.1 user_profiles Policies
CREATE POLICY "Users can view their own profile"
  ON public.user_profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
  ON public.user_profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.user_profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can delete their own profile"
  ON public.user_profiles FOR DELETE
  USING (auth.uid() = id);

-- 10.2 curricula Policies
CREATE POLICY "Curricula is readable by all authenticated users"
  ON public.curricula FOR SELECT
  TO authenticated
  USING (true);

-- 10.3 study_roadmaps Policies
CREATE POLICY "Users can view their own roadmaps"
  ON public.study_roadmaps FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own roadmaps"
  ON public.study_roadmaps FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own roadmaps"
  ON public.study_roadmaps FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own roadmaps"
  ON public.study_roadmaps FOR DELETE
  USING (auth.uid() = user_id);

-- 10.4 pyq_embeddings Policies
CREATE POLICY "PYQ embeddings are readable by all authenticated users"
  ON public.pyq_embeddings FOR SELECT
  TO authenticated
  USING (true);

-- 10.5 vault_items Policies
CREATE POLICY "Users can view their own vault items"
  ON public.vault_items FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own vault items"
  ON public.vault_items FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own vault items"
  ON public.vault_items FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own vault items"
  ON public.vault_items FOR DELETE
  USING (auth.uid() = user_id);

-- 10.6 exam_attempts Policies
CREATE POLICY "Users can view their own exam attempts"
  ON public.exam_attempts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own exam attempts"
  ON public.exam_attempts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own exam attempts"
  ON public.exam_attempts FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own exam attempts"
  ON public.exam_attempts FOR DELETE
  USING (auth.uid() = user_id);

-- 11. STORAGE BUCKET CREATION & POLICIES (study-pdfs)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'study-pdfs',
  'study-pdfs',
  false,
  52428800, -- 50 MB
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can upload own study PDFs"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'study-pdfs' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can view own study PDFs"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'study-pdfs' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete own study PDFs"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'study-pdfs' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

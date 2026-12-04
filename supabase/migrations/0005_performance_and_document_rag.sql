-- ==============================================================================
-- Migration: 0005_performance_and_document_rag.sql
-- Description: Schema for Student Document Uploads, Text Chunks for RAG,
--              Quiz/Weekend Test Attempts with Granular Topic Breakdown,
--              and Topic Performance Analytics with Row-Level Security.
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLE: STUDENT DOCUMENTS (Private Student Uploads)
CREATE TABLE IF NOT EXISTS public.student_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  mime_type TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  total_pages INTEGER DEFAULT 1,
  processing_status TEXT NOT NULL DEFAULT 'PROCESSED' CHECK (processing_status IN ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED')),
  error_message TEXT DEFAULT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_documents_user ON public.student_documents(user_id);

-- 3. TABLE: DOCUMENT CHUNKS (For RAG Document Search)
CREATE TABLE IF NOT EXISTS public.document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.student_documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  page_number INTEGER NOT NULL DEFAULT 1,
  section_heading TEXT DEFAULT NULL,
  chunk_text TEXT NOT NULL,
  token_count INTEGER DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_chunks_doc ON public.document_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_user ON public.document_chunks(user_id);

-- 4. TABLE: QUIZ & WEEKEND TEST ATTEMPTS (Granular Performance Tracking)
CREATE TABLE IF NOT EXISTS public.quiz_attempts_extended (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_type TEXT NOT NULL DEFAULT 'DAILY' CHECK (quiz_type IN ('DAILY', 'WEEKEND', 'ADAPTIVE_PRACTICE', 'TOPIC_FOCUSED')),
  subject TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  topics_covered TEXT[] NOT NULL DEFAULT '{}',
  total_questions INTEGER NOT NULL,
  correct_count INTEGER NOT NULL,
  incorrect_count INTEGER NOT NULL,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  scored_marks INTEGER NOT NULL,
  total_marks INTEGER NOT NULL,
  percentage NUMERIC(5,2) NOT NULL,
  time_spent_seconds INTEGER NOT NULL DEFAULT 0,
  question_responses JSONB NOT NULL DEFAULT '[]'::jsonb,
  topic_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_revision_recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_subj ON public.quiz_attempts_extended(user_id, subject);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_created_at ON public.quiz_attempts_extended(created_at);

-- 5. TABLE: TOPIC MASTERY ANALYTICS (Continuous Performance Signals)
CREATE TABLE IF NOT EXISTS public.student_topic_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  total_attempts INTEGER NOT NULL DEFAULT 0,
  total_questions_answered INTEGER NOT NULL DEFAULT 0,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  accuracy_rate NUMERIC(5,2) NOT NULL DEFAULT 0.0,
  classification TEXT NOT NULL DEFAULT 'NOT_ENOUGH_DATA' CHECK (classification IN ('NEEDS_PRACTICE', 'IMPROVING', 'STRONG_FOR_NOW', 'NOT_ENOUGH_DATA')),
  avg_time_spent_seconds NUMERIC(6,1) DEFAULT 0,
  last_practiced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_topic_analytics UNIQUE (user_id, subject, chapter_title, topic_name)
);

CREATE INDEX IF NOT EXISTS idx_student_topic_analytics_user ON public.student_topic_analytics(user_id);
CREATE INDEX IF NOT EXISTS idx_student_topic_classification ON public.student_topic_analytics(classification);

-- 6. TABLE: OFFICIAL SOURCE REGISTRY & BROKEN LINK REPORTS
CREATE TABLE IF NOT EXISTS public.official_source_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  authority_name TEXT NOT NULL,
  board TEXT NOT NULL,
  state_or_ut TEXT DEFAULT NULL,
  domain TEXT NOT NULL,
  title TEXT NOT NULL,
  resource_url TEXT NOT NULL UNIQUE,
  resource_type TEXT NOT NULL DEFAULT 'TEXTBOOK' CHECK (resource_type IN ('TEXTBOOK', 'SYLLABUS', 'STUDY_GUIDE', 'CURRICULUM_DOC')),
  verification_status TEXT NOT NULL DEFAULT 'OFFICIAL' CHECK (verification_status IN ('OFFICIAL', 'SUPPLEMENTARY', 'UNVERIFIED')),
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  class_grade TEXT NOT NULL,
  subject TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'English',
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  broken_reports_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_official_source_lookup ON public.official_source_registry(board, class_grade, subject);

-- 7. ROW LEVEL SECURITY POLICIES
ALTER TABLE public.student_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts_extended ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_topic_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.official_source_registry ENABLE ROW LEVEL SECURITY;

-- Student Documents RLS
CREATE POLICY "Users can manage own documents"
  ON public.student_documents
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Document Chunks RLS
CREATE POLICY "Users can access own document chunks"
  ON public.document_chunks
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Quiz Attempts Extended RLS
CREATE POLICY "Users can manage own quiz attempts"
  ON public.quiz_attempts_extended
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Student Topic Analytics RLS
CREATE POLICY "Users can view and update own topic analytics"
  ON public.student_topic_analytics
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Official Source Registry RLS (Public read for all students)
CREATE POLICY "Public read for official sources"
  ON public.official_source_registry
  FOR SELECT
  USING (true);

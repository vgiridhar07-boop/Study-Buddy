-- ==============================================================================
-- Migration: 0003_fullstack_ai_memory_and_learning_path.sql
-- Description: Full-stack persistence schema for AI memory ledger, weekly schedules,
--              learning path nodes & progress, tiered question banks, syllabus catalog,
--              and student profile extensions with Row-Level Security.
-- ==============================================================================

-- 1. EXTENSIONS TO USER PROFILES
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS grade_or_inter_year TEXT DEFAULT 'Class 10',
  ADD COLUMN IF NOT EXISTS intermediate_group TEXT DEFAULT 'MPC',
  ADD COLUMN IF NOT EXISTS study_track TEXT DEFAULT 'BOARD_EXAM_TOPPER',
  ADD COLUMN IF NOT EXISTS student_age INTEGER DEFAULT 16,
  ADD COLUMN IF NOT EXISTS current_streak INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS xp_points INTEGER DEFAULT 50,
  ADD COLUMN IF NOT EXISTS active_mastery_level INTEGER DEFAULT 2 CHECK (active_mastery_level BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT NULL;

-- 2. SYLLABUS CATALOG & CHAPTERS
CREATE TABLE IF NOT EXISTS public.syllabus_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state TEXT NOT NULL,
  board TEXT NOT NULL,
  class_grade TEXT NOT NULL,
  subject TEXT NOT NULL,
  stream_group TEXT DEFAULT NULL,
  official_pdf_url TEXT DEFAULT NULL,
  youtube_tutorial_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  syllabus_revision_diff JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_syllabus_catalog UNIQUE (state, board, class_grade, subject)
);

CREATE TABLE IF NOT EXISTS public.syllabus_chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  curriculum_id UUID NOT NULL REFERENCES public.syllabus_catalog(id) ON DELETE CASCADE,
  chapter_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  unit_title TEXT DEFAULT 'Foundational Unit',
  subtopics TEXT[] NOT NULL DEFAULT '{}',
  recommended_days INTEGER NOT NULL DEFAULT 5,
  key_formulas TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lesson_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id UUID NOT NULL REFERENCES public.syllabus_chapters(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content_markdown TEXT NOT NULL,
  exam_pitfalls TEXT DEFAULT NULL,
  pyq_sample JSONB DEFAULT NULL,
  official_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. QUESTION BANKS (TIERED 1M, 2M, 4M, 8M WITH QUESTION HASHES)
CREATE TABLE IF NOT EXISTS public.question_banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  tier INTEGER NOT NULL CHECK (tier IN (1, 2, 4, 8)),
  marks INTEGER NOT NULL,
  question_text TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_option_index INTEGER NOT NULL,
  explanation TEXT NOT NULL,
  pedagogical_tip TEXT,
  question_hash TEXT UNIQUE NOT NULL,
  difficulty TEXT DEFAULT 'MEDIUM',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_question_banks_subject_chapter
  ON public.question_banks(subject, chapter_title);

CREATE INDEX IF NOT EXISTS idx_question_banks_hash
  ON public.question_banks(question_hash);

-- 4. AI MEMORY LEDGER (DUAL-LAYER PERSISTENT AI & APP MEMORY)
CREATE TABLE IF NOT EXISTS public.ai_memory_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  completed_section_ids TEXT[] NOT NULL DEFAULT '{}',
  weak_concept_tags TEXT[] NOT NULL DEFAULT '{}',
  seen_question_hashes TEXT[] NOT NULL DEFAULT '{}',
  seen_answer_angles TEXT[] NOT NULL DEFAULT '{}',
  adaptive_pace_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.0,
  conversation_episodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  active_mastery_levels JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_study_minutes INTEGER NOT NULL DEFAULT 15,
  last_active_date DATE DEFAULT CURRENT_DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. WEEKLY SCHEDULES & STUDY ARCHIVES (7-DAY SCHEDULER & PAST RE-LEARNING ARCHIVE)
CREATE TABLE IF NOT EXISTS public.weekly_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL,
  week_start_date DATE NOT NULL,
  schedule_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_weekly_schedules_user_week UNIQUE (user_id, week_start_date)
);

CREATE TABLE IF NOT EXISTS public.study_archives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date_string DATE NOT NULL,
  subject TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  snapshot_notes TEXT,
  quiz_score JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_study_archives_user_date UNIQUE (user_id, date_string, subject)
);

-- 6. LEARNING PATH NODES & USER PROGRESS (5 MASTERY TIERS)
CREATE TABLE IF NOT EXISTS public.learning_path_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 5),
  title TEXT NOT NULL,
  badge TEXT NOT NULL,
  color TEXT NOT NULL,
  description TEXT NOT NULL,
  gate_requirement TEXT NOT NULL,
  question_type TEXT NOT NULL,
  CONSTRAINT uq_learning_path_nodes UNIQUE (subject, chapter_title, level)
);

CREATE TABLE IF NOT EXISTS public.user_node_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  node_id UUID NOT NULL REFERENCES public.learning_path_nodes(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'LOCKED' CHECK (status IN ('LOCKED', 'AVAILABLE', 'IN_PROGRESS', 'MASTERED')),
  score INTEGER DEFAULT 0,
  completed_at TIMESTAMPTZ DEFAULT NULL,
  CONSTRAINT uq_user_node_progress UNIQUE (user_id, node_id)
);

-- 7. ENABLE ROW-LEVEL SECURITY (RLS)
ALTER TABLE public.ai_memory_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_archives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_node_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_banks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_path_nodes ENABLE ROW LEVEL SECURITY;

-- Public read policies for catalogs
CREATE POLICY "Public read on syllabus_catalog" ON public.syllabus_catalog FOR SELECT TO authenticated, anon USING (true);
CREATE POLICY "Public read on syllabus_chapters" ON public.syllabus_chapters FOR SELECT TO authenticated, anon USING (true);
CREATE POLICY "Public read on lesson_notes" ON public.lesson_notes FOR SELECT TO authenticated, anon USING (true);
CREATE POLICY "Public read on question_banks" ON public.question_banks FOR SELECT TO authenticated, anon USING (true);
CREATE POLICY "Public read on learning_path_nodes" ON public.learning_path_nodes FOR SELECT TO authenticated, anon USING (true);

-- User-scoped policies
CREATE POLICY "Users can manage own ai_memory_ledger" ON public.ai_memory_ledger
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage own weekly_schedules" ON public.weekly_schedules
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage own study_archives" ON public.study_archives
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage own user_node_progress" ON public.user_node_progress
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

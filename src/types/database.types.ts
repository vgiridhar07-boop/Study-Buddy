export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type BoardType = 'CBSE' | 'ICSE' | 'State Board';
export type VaultCategory =
  | 'detailed_notes'
  | 'user_custom_notes'
  | 'handwritten_photos'
  | 'web_searched_notes'
  | 'govt_study_guides'
  | 'textbook_pdfs'
  | 'prebuilt_qa'
  | 'question_banks'
  | 'flashcards'
  | 'cheat_sheets';

export type MarkTier = 1 | 2 | 4 | 8;
export type StudyHorizon = 30 | 60 | 90;

export interface SyllabusRevisionAlert {
  detectedAt: string;
  previousHash: string;
  newHash: string;
  summary: string;
  addedChapters: string[];
  removedChapters: string[];
  modifiedChapters: string[];
}

export interface YouTubeVideoPayload {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  duration?: string;
  language: string;
  relevanceScore?: number;
}

export interface TierBreakdown {
  '1M'?: { scored: number; total: number };
  '2M'?: { scored: number; total: number };
  '4M'?: { scored: number; total: number };
  '8M'?: { scored: number; total: number };
}

export interface DatabaseRelationship {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
}

export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          class_grade: number;
          board: BoardType;
          state: string;
          target_subjects: string[];
          active_subject: string;
          preferred_language: string;
          study_horizon_days: StudyHorizon;
          academic_year: string;
          onboarding_completed: boolean;
          syllabus_revision_alert: SyllabusRevisionAlert | null;
          last_syllabus_check_at: string;
          grade_or_inter_year?: string;
          intermediate_group?: string;
          study_track?: string;
          student_age?: number;
          current_streak?: number;
          xp_points?: number;
          active_mastery_level?: number;
          avatar_url?: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          email: string;
          class_grade?: number;
          board?: BoardType;
          state?: string;
          target_subjects?: string[];
          active_subject?: string;
          preferred_language?: string;
          study_horizon_days?: StudyHorizon;
          academic_year?: string;
          onboarding_completed?: boolean;
          syllabus_revision_alert?: SyllabusRevisionAlert | null;
          last_syllabus_check_at?: string;
          grade_or_inter_year?: string;
          intermediate_group?: string;
          study_track?: string;
          student_age?: number;
          current_streak?: number;
          xp_points?: number;
          active_mastery_level?: number;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          class_grade?: number;
          board?: BoardType;
          state?: string;
          target_subjects?: string[];
          active_subject?: string;
          preferred_language?: string;
          study_horizon_days?: StudyHorizon;
          academic_year?: string;
          onboarding_completed?: boolean;
          syllabus_revision_alert?: SyllabusRevisionAlert | null;
          last_syllabus_check_at?: string;
          grade_or_inter_year?: string;
          intermediate_group?: string;
          study_track?: string;
          student_age?: number;
          current_streak?: number;
          xp_points?: number;
          active_mastery_level?: number;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      curricula: {
        Row: {
          id: string;
          board: BoardType;
          class_grade: number;
          state: string;
          subject: string;
          academic_year: string;
          board_authority_name: string;
          syllabus_hash: string;
          syllabus_json: Json;
          official_textbooks_json: Json;
          official_guides_json: Json;
          source_urls: string[];
          is_preloaded: boolean;
          last_verified_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          board: BoardType;
          class_grade: number;
          state: string;
          subject: string;
          academic_year: string;
          board_authority_name?: string;
          syllabus_hash: string;
          syllabus_json: Json;
          official_textbooks_json?: Json;
          official_guides_json?: Json;
          source_urls?: string[];
          is_preloaded?: boolean;
          last_verified_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          board?: BoardType;
          class_grade?: number;
          state?: string;
          subject?: string;
          academic_year?: string;
          board_authority_name?: string;
          syllabus_hash?: string;
          syllabus_json?: Json;
          official_textbooks_json?: Json;
          official_guides_json?: Json;
          source_urls?: string[];
          is_preloaded?: boolean;
          last_verified_at?: string;
          updated_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      study_roadmaps: {
        Row: {
          id: string;
          user_id: string;
          curriculum_id: string;
          subject: string;
          day_number: number;
          scheduled_date: string;
          unit_title: string;
          chapter_number: number;
          chapter_title: string;
          micro_topics: string[];
          learning_objectives: string[];
          youtube_videos: Json;
          vault_note_id: string | null;
          is_completed: boolean;
          completed_at: string | null;
          needs_review_from_diff: boolean;
        };
        Insert: {
          id?: string;
          user_id: string;
          curriculum_id: string;
          subject: string;
          day_number: number;
          scheduled_date: string;
          unit_title: string;
          chapter_number: number;
          chapter_title: string;
          micro_topics: string[];
          learning_objectives: string[];
          youtube_videos?: Json;
          vault_note_id?: string | null;
          is_completed?: boolean;
          completed_at?: string | null;
          needs_review_from_diff?: boolean;
        };
        Update: {
          id?: string;
          user_id?: string;
          curriculum_id?: string;
          subject?: string;
          day_number?: number;
          scheduled_date?: string;
          unit_title?: string;
          chapter_number?: number;
          chapter_title?: string;
          micro_topics?: string[];
          learning_objectives?: string[];
          youtube_videos?: Json;
          vault_note_id?: string | null;
          is_completed?: boolean;
          completed_at?: string | null;
          needs_review_from_diff?: boolean;
        };
        Relationships: DatabaseRelationship[];
      };
      pyq_embeddings: {
        Row: {
          id: string;
          board: string;
          class_grade: number;
          state: string;
          subject: string;
          exam_year: number;
          chapter_title: string;
          question_text: string;
          official_solution: string | null;
          mark_weightage: MarkTier;
          question_style: string;
          frequency_score: number;
          embedding: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          board: string;
          class_grade: number;
          state: string;
          subject: string;
          exam_year: number;
          chapter_title: string;
          question_text: string;
          official_solution?: string | null;
          mark_weightage: MarkTier;
          question_style: string;
          frequency_score?: number;
          embedding: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          board?: string;
          class_grade?: number;
          state?: string;
          subject?: string;
          exam_year?: number;
          chapter_title?: string;
          question_text?: string;
          official_solution?: string | null;
          mark_weightage?: MarkTier;
          question_style?: string;
          frequency_score?: number;
          embedding?: string;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      vault_items: {
        Row: {
          id: string;
          user_id: string;
          state: string;
          board: string;
          class_grade: number;
          subject: string;
          chapter_number: number;
          chapter_title: string;
          sub_topic: string | null;
          category: VaultCategory;
          mark_tier: MarkTier | null;
          title: string;
          content_markdown: string | null;
          extracted_ocr_text: string | null;
          ai_generated_lesson_markdown: string | null;
          ai_accuracy_audit: Json | null;
          structured_payload: Json;
          source_urls: string[];
          translations_cache: Json;
          pdf_storage_path: string | null;
          pdf_public_url: string | null;
          file_storage_path: string | null;
          file_public_url: string | null;
          file_mime_type: string | null;
          embedding: string | null;
          is_bookmarked: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          state?: string;
          board?: string;
          class_grade?: number;
          subject: string;
          chapter_number?: number;
          chapter_title?: string;
          sub_topic?: string | null;
          category: VaultCategory;
          mark_tier?: MarkTier | null;
          title: string;
          content_markdown?: string | null;
          extracted_ocr_text?: string | null;
          ai_generated_lesson_markdown?: string | null;
          ai_accuracy_audit?: Json | null;
          structured_payload?: Json;
          source_urls?: string[];
          translations_cache?: Json;
          pdf_storage_path?: string | null;
          pdf_public_url?: string | null;
          file_storage_path?: string | null;
          file_public_url?: string | null;
          file_mime_type?: string | null;
          embedding?: string | null;
          is_bookmarked?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          state?: string;
          board?: string;
          class_grade?: number;
          subject?: string;
          chapter_number?: number;
          chapter_title?: string;
          sub_topic?: string | null;
          category?: VaultCategory;
          mark_tier?: MarkTier | null;
          title?: string;
          content_markdown?: string | null;
          extracted_ocr_text?: string | null;
          ai_generated_lesson_markdown?: string | null;
          ai_accuracy_audit?: Json | null;
          structured_payload?: Json;
          source_urls?: string[];
          translations_cache?: Json;
          pdf_storage_path?: string | null;
          pdf_public_url?: string | null;
          file_storage_path?: string | null;
          file_public_url?: string | null;
          file_mime_type?: string | null;
          embedding?: string | null;
          is_bookmarked?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      exam_attempts: {
        Row: {
          id: string;
          user_id: string;
          subject: string;
          week_number: number;
          total_marks: number;
          scored_marks: number;
          tier_breakdown: Json;
          ai_feedback_summary: string;
          question_responses: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          subject: string;
          week_number: number;
          total_marks: number;
          scored_marks: number;
          tier_breakdown: Json;
          ai_feedback_summary: string;
          question_responses: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          subject?: string;
          week_number?: number;
          total_marks?: number;
          scored_marks?: number;
          tier_breakdown?: Json;
          ai_feedback_summary?: string;
          question_responses?: Json;
          created_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      ai_memory_ledger: {
        Row: {
          id: string;
          user_id: string;
          completed_section_ids: string[];
          weak_concept_tags: string[];
          seen_question_hashes: string[];
          seen_answer_angles: string[];
          adaptive_pace_multiplier: number;
          conversation_episodes: Json;
          active_mastery_levels: Json;
          total_study_minutes: number;
          last_active_date: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          completed_section_ids?: string[];
          weak_concept_tags?: string[];
          seen_question_hashes?: string[];
          seen_answer_angles?: string[];
          adaptive_pace_multiplier?: number;
          conversation_episodes?: Json;
          active_mastery_levels?: Json;
          total_study_minutes?: number;
          last_active_date?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          completed_section_ids?: string[];
          weak_concept_tags?: string[];
          seen_question_hashes?: string[];
          seen_answer_angles?: string[];
          adaptive_pace_multiplier?: number;
          conversation_episodes?: Json;
          active_mastery_levels?: Json;
          total_study_minutes?: number;
          last_active_date?: string | null;
          updated_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      weekly_schedules: {
        Row: {
          id: string;
          user_id: string;
          week_number: number;
          week_start_date: string;
          schedule_data: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          week_number: number;
          week_start_date: string;
          schedule_data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          week_number?: number;
          week_start_date?: string;
          schedule_data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      study_archives: {
        Row: {
          id: string;
          user_id: string;
          date_string: string;
          subject: string;
          chapter_title: string;
          snapshot_notes: string | null;
          quiz_score: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          date_string: string;
          subject: string;
          chapter_title: string;
          snapshot_notes?: string | null;
          quiz_score?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          date_string?: string;
          subject?: string;
          chapter_title?: string;
          snapshot_notes?: string | null;
          quiz_score?: Json | null;
          created_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      learning_path_nodes: {
        Row: {
          id: string;
          subject: string;
          chapter_title: string;
          level: number;
          title: string;
          badge: string;
          color: string;
          description: string;
          gate_requirement: string;
          question_type: string;
        };
        Insert: {
          id?: string;
          subject: string;
          chapter_title: string;
          level: number;
          title: string;
          badge: string;
          color: string;
          description: string;
          gate_requirement: string;
          question_type: string;
        };
        Update: {
          id?: string;
          subject?: string;
          chapter_title?: string;
          level?: number;
          title?: string;
          badge?: string;
          color?: string;
          description?: string;
          gate_requirement?: string;
          question_type?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      user_node_progress: {
        Row: {
          id: string;
          user_id: string;
          node_id: string;
          status: string;
          score: number;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          node_id: string;
          status?: string;
          score?: number;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          node_id?: string;
          status?: string;
          score?: number;
          completed_at?: string | null;
        };
        Relationships: DatabaseRelationship[];
      };
      question_banks: {
        Row: {
          id: string;
          subject: string;
          chapter_title: string;
          tier: number;
          marks: number;
          question_text: string;
          options: Json;
          correct_option_index: number;
          explanation: string;
          pedagogical_tip: string | null;
          question_hash: string;
          difficulty: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          subject: string;
          chapter_title: string;
          tier: number;
          marks: number;
          question_text: string;
          options?: Json;
          correct_option_index: number;
          explanation: string;
          pedagogical_tip?: string | null;
          question_hash: string;
          difficulty?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          subject?: string;
          chapter_title?: string;
          tier?: number;
          marks?: number;
          question_text?: string;
          options?: Json;
          correct_option_index?: number;
          explanation?: string;
          pedagogical_tip?: string | null;
          question_hash?: string;
          difficulty?: string | null;
          created_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      syllabus_catalog: {
        Row: {
          id: string;
          state: string;
          board: string;
          class_grade: string;
          subject: string;
          stream_group: string | null;
          official_pdf_url: string | null;
          youtube_tutorial_ids: Json;
          syllabus_revision_diff: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          state: string;
          board: string;
          class_grade: string;
          subject: string;
          stream_group?: string | null;
          official_pdf_url?: string | null;
          youtube_tutorial_ids?: Json;
          syllabus_revision_diff?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          state?: string;
          board?: string;
          class_grade?: string;
          subject?: string;
          stream_group?: string | null;
          official_pdf_url?: string | null;
          youtube_tutorial_ids?: Json;
          syllabus_revision_diff?: Json;
          created_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      syllabus_chapters: {
        Row: {
          id: string;
          curriculum_id: string;
          chapter_number: number;
          title: string;
          unit_title: string | null;
          subtopics: string[];
          recommended_days: number;
          key_formulas: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          curriculum_id: string;
          chapter_number: number;
          title: string;
          unit_title?: string | null;
          subtopics?: string[];
          recommended_days?: number;
          key_formulas?: string[];
          created_at?: string;
        };
        Update: {
          id?: string;
          curriculum_id?: string;
          chapter_number?: number;
          title?: string;
          unit_title?: string | null;
          subtopics?: string[];
          recommended_days?: number;
          key_formulas?: string[];
          created_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
      lesson_notes: {
        Row: {
          id: string;
          chapter_id: string;
          title: string;
          content_markdown: string;
          exam_pitfalls: string | null;
          pyq_sample: Json | null;
          official_sources: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          chapter_id: string;
          title: string;
          content_markdown: string;
          exam_pitfalls?: string | null;
          pyq_sample?: Json | null;
          official_sources?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          chapter_id?: string;
          title?: string;
          content_markdown?: string;
          exam_pitfalls?: string | null;
          pyq_sample?: Json | null;
          official_sources?: Json;
          created_at?: string;
        };
        Relationships: DatabaseRelationship[];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      match_pyq_embeddings: {
        Args: {
          query_embedding: string;
          match_board: string;
          match_class: number;
          match_subject: string;
          filter_marks?: number | null;
          match_threshold?: number;
          match_count?: number;
        };
        Returns: {
          id: string;
          exam_year: number;
          chapter_title: string;
          question_text: string;
          official_solution: string | null;
          mark_weightage: number;
          question_style: string;
          frequency_score: number;
          similarity: number;
        }[];
      };
      match_vault_context: {
        Args: {
          query_embedding: string;
          target_user_id: string;
          filter_subject?: string | null;
          match_threshold?: number;
          match_count?: number;
        };
        Returns: {
          id: string;
          category: string;
          title: string;
          chapter_title: string;
          content_markdown: string | null;
          extracted_ocr_text: string | null;
          ai_generated_lesson_markdown: string | null;
          source_urls: string[];
          similarity: number;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

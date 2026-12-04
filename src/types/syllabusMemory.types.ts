// ==============================================================================
// SmartEdu Syllabus Memory & Ingestion Types
// Strict Data Contracts for Full Web Syllabus Ingestion & Browser Memory
// ==============================================================================

export interface StudentSyllabusProfile {
  userId: string;
  stateName: string;          // e.g., "Andhra Pradesh", "Telangana", "Maharashtra", "Delhi (NCT)"
  boardCode: string;          // e.g., "CBSE", "ICSE", "BIEAP", "TSBIE", "AP_SCERT", "STATE_BOARD"
  classLevel: string;         // e.g., "Class 10", "Class 11", "Class 12", "Intermediate 1st Year", "Intermediate 2nd Year"
  streamCode?: string | null; // e.g., "MPC", "BiPC", "MEC", "CEC", "HEC", "General", "PCMB"
  medium: string;             // e.g., "English", "Telugu", "Hindi", "Tamil"
  academicYear: string;       // e.g., "2026-2027"
}

export interface SyllabusSubtopicNode {
  id: string;
  code: string;                 // e.g., "1.2.1"
  title: string;
  detailedPoints: string[];     // Complete bullet points covered in this subtopic
  keyFormulasOrConcepts: string[];
  isCompleted?: boolean;
}

export interface SyllabusTopicNode {
  id: string;
  code: string;                 // e.g., "1.2"
  title: string;
  summary: string;
  estimatedMinutes: number;
  questionBankTags: ('1M' | '2M' | '4M' | '8M')[];
  subtopics: SyllabusSubtopicNode[];
}

export interface SyllabusChapterNode {
  id: string;
  chapterNumber: number;
  title: string;
  unitTitle: string;
  marksWeightage: number;
  estimatedHours: number;
  officialTextbookUrl?: string;
  youtubeQuery: string;
  learningObjectives: string[];
  topics: SyllabusTopicNode[];
}

export interface SyllabusSubjectNode {
  id: string;
  subjectCode: string;
  subjectName: string;          // e.g., "Mathematics IA", "Physics", "Chemistry", "English"
  category: 'Core' | 'Language' | 'Elective' | 'Practical / Lab';
  totalMarks: number;
  totalChapters: number;
  totalTopics: number;
  chapters: SyllabusChapterNode[];
}

export interface CompleteSyllabusPayload {
  syllabusKey: string;
  profile: StudentSyllabusProfile;
  sourceUrls: string[];
  fetchedFromWebAt: string;
  contentHash: string;
  stats: {
    totalSubjects: number;
    totalChapters: number;
    totalTopics: number;
    totalSubtopics: number;
  };
  subjects: SyllabusSubjectNode[];
}

export interface FlatSearchItem {
  id: string;
  type: 'subject' | 'chapter' | 'topic' | 'subtopic';
  subjectId: string;
  subjectName: string;
  chapterId?: string;
  chapterTitle?: string;
  topicId?: string;
  title: string;
  code: string;
  keywords: string;
}

export type HydrationStatus = 'idle' | 'fetching_web' | 'hydrating_memory' | 'ready' | 'error';

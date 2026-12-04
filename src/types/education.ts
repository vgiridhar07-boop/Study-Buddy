export type EducationBoard = 'CBSE' | 'ICSE' | 'STATE_BOARD';

export type LiveClassStudyMode = 'BOOK_VIEW' | 'AI_NOTES' | 'SPLIT_VIEW';

export type AiNotesDepth = 'STANDARD' | 'SIMPLIFIED' | 'EXAM_PREP';

export interface StudentAcademicProfile {
  id: string;
  fullName?: string;
  board: EducationBoard;
  stateCode: string;
  stateName: string;
  classLevel: string;
  stream?: string;
  medium: string;
  updatedAt: string;
}

export interface OfficialGovtPortal {
  id: string;
  name: string;
  board: EducationBoard | 'ALL';
  stateCode: string | 'ALL';
  stateName?: string;
  url: string;
  domain: string;
  description: string;
  supportedClasses: string;
  languages: string[];
  isDirectPdfPortal: boolean;
  isPrimaryForMatch?: boolean;
  notes?: string;
}

export interface LocalBookRecord {
  id: string;
  userId: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  board: EducationBoard;
  stateCode: string;
  classLevel: string;
  subject: string;
  medium: string;
  chapterRange?: string;
  pageCount: number;
  importedAt: string;
  lastOpenedPage: number;
  bookmarks: number[];
  sourcePortalId?: string;
  indexedPagesCount?: number;
}

export interface LiveClassSession {
  id: string;
  title: string;
  subject: string;
  chapter: string;
  topic: string;
  board: EducationBoard;
  stateCode: string;
  classLevel: string;
  instructorName: string;
  status: 'LIVE' | 'UPCOMING' | 'ENDED';
  streamUrl?: string;
}

export interface AiLiveNote {
  id: string;
  sessionId: string;
  topic: string;
  board: EducationBoard;
  stateCode: string;
  classLevel: string;
  subject: string;
  depth: AiNotesDepth;
  markdownContent: string;
  groundedInPdfPage?: number;
  createdAt: string;
}

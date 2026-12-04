import { z } from 'zod';
import { BoardType, StudyHorizon } from './database.types';

export type BoardCategory = 'CBSE' | 'ICSE' | 'STATE_BOARD';

export interface UserSessionState {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  googleLinked?: boolean;
  googleAvatarUrl?: string;
  isAuthenticated: boolean;
}

export interface AppAcademicContext {
  user: UserSessionState;
  selectedState: string;
  boardCategory: BoardCategory;
  classGrade: string; // e.g. "Class 10", "Intermediate 1st Year", "Class 12"
  intermediateGroup?: string; // 'MPC' | 'BiPC' | 'MEC' | 'CEC' | 'HEC' | 'PCMB'
  studyTrack?: string; // 'REGULAR_BOARD_MASTER' | 'ENGINEERING_COMPETITIVE' | ...
  studentAge?: number;
  academicCalendarType?: string;
  activeSubject: string;
  preferredLanguage: string;
  academicYear: string;
}

export interface VaultNoteItem {
  id: string;
  title: string;
  contentMarkdown: string;
  tags: string[];
  state: string;
  boardCategory: BoardCategory;
  classGrade: string;
  subject: string;
  chapter: string;
  sourceUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VaultPhotoItem {
  id: string;
  title: string;
  fileUrl: string; // Blob URL, public storage URL, or base64 data
  subject: string;
  chapter: string;
  notes?: string;
  createdAt: string;
}

export interface OfficialTextbookItem {
  id: string;
  title: string;
  state: string;
  boardCategory: BoardCategory;
  classGrade: string;
  subject: string;
  medium: string;
  officialSource: string; // e.g. "NCERT Portal", "AP SCERT", "TGSCERT", "Balbharati"
  pdfUrl: string;
  fileSize: string;
  pageCount: number;
}

export interface MicroTopicNode {
  id: string;
  title: string;
  estimatedMinutes: number;
  keyFormulasOrConcepts: string[];
  learningObjectives: string[];
}

export interface ChapterNode {
  chapterNumber: number;
  chapterTitle: string;
  weightageMarks: number;
  microTopics: MicroTopicNode[];
}

export interface CurriculumUnit {
  unitNumber: number;
  unitTitle: string;
  chapters: ChapterNode[];
}

export interface SyllabusTreeJSON {
  board: BoardType;
  classGrade: number;
  state: string;
  subject: string;
  academicYear: string;
  units: CurriculumUnit[];
}

export const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Telangana',
  'Karnataka',
  'Tamil Nadu',
  'Maharashtra',
  'Kerala',
  'Delhi (NCT)',
  'Uttar Pradesh',
  'Gujarat',
  'West Bengal',
  'Rajasthan',
  'Madhya Pradesh',
  'Bihar',
  'Punjab',
  'Haryana',
  'Odisha',
  'Assam',
  'Jharkhand',
  'Chhattisgarh',
  'Uttarakhand',
  'Himachal Pradesh',
  'Goa',
  'Tripura',
  'Meghalaya',
  'Manipur',
  'Nagaland',
  'Mizoram',
  'Sikkim',
  'Arunachal Pradesh',
  // Union Territories
  'Chandigarh',
  'Jammu and Kashmir',
  'Ladakh',
  'Puducherry',
  'Andaman and Nicobar Islands',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Lakshadweep',
] as const;

export const SUPPORTED_LANGUAGES = [
  'English',
  'Telugu',
  'Hindi',
  'Tamil',
  'Kannada',
  'Malayalam',
  'Marathi',
  'Bengali',
  'Gujarati',
  'Odia',
  'Punjabi',
  'Urdu',
] as const;

export const ALL_CLASSES = [
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
] as const;

export const ALL_SUBJECTS = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
  'Science',
  'Social Studies',
  'English',
  'Computer Science',
  'Economics',
  'Accountancy',
] as const;

export const GRADE_SUBJECT_MAP: Record<string, string[]> = {
  primary: ['English', 'Mathematics', 'Environmental Studies', 'General Science'],
  middle: ['Mathematics', 'Science', 'Social Studies', 'English', 'Hindi'],
  secondary: ['Mathematics', 'Science', 'Social Studies', 'English', 'Computer Applications'],
  higherSecondaryScience: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English'],
  higherSecondaryCommerce: ['Accountancy', 'Business Studies', 'Economics', 'Mathematics', 'English'],
  higherSecondaryHumanities: ['History', 'Geography', 'Political Science', 'Economics', 'English'],
};

export const OnboardingProfileSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  classGrade: z.number().int().min(1).max(12),
  board: z.enum(['CBSE', 'ICSE', 'State Board']),
  state: z.string().min(1, 'State / UT is required'),
  targetSubjects: z.array(z.string()).min(1, 'Select at least one subject'),
  preferredLanguage: z.enum(SUPPORTED_LANGUAGES),
  studyHorizonDays: z.union([z.literal(30), z.literal(60), z.literal(90)]),
  academicYear: z.string().min(4),
  gradeOrInterYear: z.string().optional(),
  intermediateGroup: z.string().optional(),
  studyTrack: z.string().optional(),
  studentAge: z.number().optional(),
});

export type OnboardingProfileInput = z.infer<typeof OnboardingProfileSchema>;

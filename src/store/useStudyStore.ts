import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  BoardCategory,
  UserSessionState,
  VaultNoteItem,
  VaultPhotoItem,
  OfficialTextbookItem,
} from '@/types/curriculum.types';
import { MarkTier } from '@/types/database.types';
import {
  IntermediateGroup,
  StudyTrack,
  getEducationStructureType,
  isPost10thLevel,
} from '@/config/indianEducationStructure';
import type { LiveClassStudyMode } from '@/types/education';

export interface QuizQuestionItem {
  id: string;
  tier: MarkTier;
  question: string;
  options?: string[];
  correctOptionIndex?: number;
  explanation: string;
  marks: number;
}

export interface StudyDayItem {
  dayNumber: number;
  unitTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  microTopics: string[];
  learningObjectives: string[];
  isCompleted: boolean;
  needsReviewFromDiff: boolean;
  youtubeVideos: {
    videoId: string;
    title: string;
    channelTitle: string;
    thumbnailUrl: string;
    language: string;
  }[];
}

interface StudyState {
  // AppAcademicContext
  user: UserSessionState;
  selectedState: string;
  boardCategory: BoardCategory;
  classGrade: string;
  studentAge: number;
  intermediateGroup: IntermediateGroup;
  studyTrack: StudyTrack;
  academicCalendarType: string;
  activeSubject: string;
  preferredLanguage: string;
  academicYear: string;
  liveClassPreferredMode: LiveClassStudyMode;
  profileUpdatedAt: string;

  // Real Vault Storage: Persistent Notes
  savedNotes: VaultNoteItem[];
  // Real Vault Storage: Photos & Handwritten Scans
  savedPhotos: VaultPhotoItem[];

  // Official Government Textbook PDFs
  officialTextbooks: OfficialTextbookItem[];

  // Daily Roadmap
  currentDay: number;
  roadmapDays: StudyDayItem[];

  // Exam Quiz State
  activeQuizTier: MarkTier | 'ALL';
  currentQuestionIndex: number;
  selectedAnswers: Record<string, number>;
  quizSubmitted: boolean;
  quizScore: number;

  // Actions
  setUser: (user: Partial<UserSessionState> | null) => void;
  setSelectedState: (state: string) => void;
  setBoardCategory: (board: BoardCategory) => void;
  setClassGrade: (grade: string) => void;
  setStudentAge: (age: number) => void;
  setIntermediateGroup: (group: IntermediateGroup) => void;
  setStudyTrack: (track: StudyTrack) => void;
  setAcademicCalendarType: (calendarType: string) => void;
  setActiveSubject: (subject: string) => void;
  setPreferredLanguage: (lang: string) => void;
  setLiveClassPreferredMode: (mode: LiveClassStudyMode) => void;
  setAcademicContext: (
    context: Partial<{
      state: string;
      board: BoardCategory;
      classGrade: string;
      studentAge: number;
      intermediateGroup: IntermediateGroup;
      studyTrack: StudyTrack;
      academicCalendarType: string;
      subject: string;
      preferredLanguage: string;
    }>
  ) => void;

  // Vault Actions
  addNote: (note: Omit<VaultNoteItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateNote: (id: string, updates: Partial<VaultNoteItem>) => void;
  deleteNote: (id: string) => void;

  addPhoto: (photo: Omit<VaultPhotoItem, 'id' | 'createdAt'>) => void;
  deletePhoto: (id: string) => void;

  // Roadmap & Quiz Actions
  setCurrentDay: (day: number) => void;
  toggleDayCompletion: (dayNumber: number) => void;
  setActiveQuizTier: (tier: MarkTier | 'ALL') => void;
  selectQuizAnswer: (questionId: string, optionIndex: number) => void;
  submitQuiz: (score: number) => void;
  resetQuiz: () => void;
}

const INITIAL_NOTES: VaultNoteItem[] = [
  {
    id: 'note-1',
    title: 'Coulombs Law & Vector Superposition',
    contentMarkdown:
      '## Coulombs Law in Vector Form\n\n$$\\vec{F}_{12} = \\frac{1}{4\\pi\\varepsilon_0} \\frac{q_1 q_2}{|\\vec{r}_{12}|^2} \\hat{r}_{12}$$\n\n### Key Board Points:\n- Satisfies Newtons third law: $\\vec{F}_{12} = -\\vec{F}_{21}$.\n- Independent of presence of other charges (Superposition Principle).',
    tags: ['Formula', 'Derivation', 'High-Yield'],
    state: 'Andhra Pradesh',
    boardCategory: 'STATE_BOARD',
    classGrade: 'Class 12',
    subject: 'Physics',
    chapter: 'Electric Charges and Fields',
    sourceUrl: 'https://bse.ap.gov.in',
    createdAt: '2026-11-14T10:00:00Z',
    updatedAt: '2026-11-14T10:00:00Z',
  },
  {
    id: 'note-2',
    title: 'Gausss Law Symmetrical Cylindrical Surface',
    contentMarkdown:
      'Total electric flux through Gaussian cylinder:\n$$\\oint \\vec{E} \\cdot d\\vec{A} = E(2\\pi r L) = \\frac{\\lambda L}{\\varepsilon_0}$$\nTherefore:\n$$E = \\frac{\\lambda}{2\\pi\\varepsilon_0 r}$$\nAlways state that flux through flat circular bases is zero because $\\vec{E} \\perp \\hat{n}$.',
    tags: ['Gauss Law', 'Derivation', 'Board Hot'],
    state: 'Delhi (NCT)',
    boardCategory: 'CBSE',
    classGrade: 'Class 12',
    subject: 'Physics',
    chapter: 'Electric Charges and Fields',
    sourceUrl: 'https://ncert.nic.in',
    createdAt: '2026-11-15T08:30:00Z',
    updatedAt: '2026-11-15T08:30:00Z',
  },
];

const INITIAL_PHOTOS: VaultPhotoItem[] = [
  {
    id: 'photo-1',
    title: 'Handwritten Derivation: Electric Dipole on Axial Line',
    fileUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80',
    subject: 'Physics',
    chapter: 'Electric Charges & Fields',
    notes: 'Camera scan of classroom notebook: remember negative sign on potential derivation.',
    createdAt: '2026-11-15T09:15:00Z',
  },
  {
    id: 'photo-2',
    title: 'Classroom Whiteboard: Circuit Kirchhoffs Loop Analysis',
    fileUrl: 'https://images.unsplash.com/photo-1517842645767-c639042777db?w=800&auto=format&fit=crop&q=80',
    subject: 'Physics',
    chapter: 'Current Electricity',
    notes: 'Snapshot of sign convention for multi-loop mesh analysis.',
    createdAt: '2026-11-15T09:45:00Z',
  },
];

const DEFAULT_ROADMAP_DAYS: StudyDayItem[] = [
  {
    dayNumber: 1,
    unitTitle: 'Unit 1: Electrodynamics & Charge Foundations',
    chapterNumber: 1,
    chapterTitle: 'Electric Charges and Fields',
    microTopics: ['Coulombs Law & Vector Form', 'Electric Flux Calculation', 'Gauss Law Symmetrical Surfaces'],
    learningObjectives: [
      'Derive electric field due to an infinite line of charge',
      'Calculate flux through closed Gaussian surfaces',
    ],
    isCompleted: true,
    needsReviewFromDiff: false,
    youtubeVideos: [
      {
        videoId: 'bHIhgxav9LY',
        title: 'Class 12 Physics: Electric Charges and Fields Complete Chapter',
        channelTitle: 'Physics Wallah',
        thumbnailUrl: 'https://i.ytimg.com/vi/bHIhgxav9LY/hqdefault.jpg',
        language: 'English',
      },
    ],
  },
  {
    dayNumber: 2,
    unitTitle: 'Unit 1: Electrodynamics & Charge Foundations',
    chapterNumber: 2,
    chapterTitle: 'Electrostatic Potential and Capacitance',
    microTopics: ['Equipotential Surfaces', 'Capacitors in Series & Parallel', 'Dielectric Polarization'],
    learningObjectives: [
      'Derive energy stored in a charged parallel plate capacitor',
      'Determine capacitance with dielectric slab insertion',
    ],
    isCompleted: false,
    needsReviewFromDiff: false,
    youtubeVideos: [
      {
        videoId: 'Y4e4_b6W6sE',
        title: 'Capacitance & Dielectrics Masterclass with Board HOTS',
        channelTitle: 'LearnoHub',
        thumbnailUrl: 'https://i.ytimg.com/vi/Y4e4_b6W6sE/hqdefault.jpg',
        language: 'English',
      },
    ],
  },
];

export const getSubjectsForClass = (
  classGrade: string,
  intermediateGroup?: IntermediateGroup
): string[] => {
  if (isPost10thLevel(classGrade)) {
    if (intermediateGroup === 'MPC') {
      return ['Mathematics', 'Physics', 'Chemistry', 'English', 'Computer Science'];
    }
    if (intermediateGroup === 'BiPC') {
      return ['Botany', 'Zoology', 'Physics', 'Chemistry', 'English'];
    }
    if (intermediateGroup === 'MEC') {
      return ['Mathematics', 'Economics', 'Commerce', 'Accountancy', 'English'];
    }
    if (intermediateGroup === 'CEC') {
      return ['Civics', 'Economics', 'Commerce', 'Accountancy', 'English'];
    }
    if (intermediateGroup === 'HEC') {
      return ['History', 'Economics', 'Civics', 'Public Administration', 'English'];
    }
    if (intermediateGroup === 'PCMB') {
      return ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English'];
    }
    if (intermediateGroup === 'PCMC') {
      return ['Physics', 'Chemistry', 'Mathematics', 'Computer Science', 'English'];
    }
    if (intermediateGroup === 'COMMERCE_WITH_MATHS') {
      return ['Accountancy', 'Business Studies', 'Economics', 'Mathematics', 'English'];
    }
    if (intermediateGroup === 'COMMERCE_WITHOUT_MATHS') {
      return ['Accountancy', 'Business Studies', 'Economics', 'Informatics Practices', 'English'];
    }
    if (intermediateGroup === 'HUMANITIES_ARTS') {
      return ['History', 'Political Science', 'Economics', 'Psychology', 'English'];
    }
    return [
      'Physics',
      'Chemistry',
      'Mathematics',
      'Biology',
      'Economics',
      'Accountancy',
      'Commerce',
      'Computer Science',
      'English',
    ];
  }

  const gradeNum = parseInt(classGrade.replace(/\D/g, ''), 10) || 10;
  if (gradeNum >= 6) {
    return [
      'Science',
      'Mathematics',
      'Social Studies',
      'English',
      'Physics',
      'Chemistry',
      'Biology',
      'Computer Science',
    ];
  } else {
    return ['English', 'Mathematics', 'Environmental Studies', 'General Science'];
  }
};

export const useStudyStore = create<StudyState>()(
  persist(
    (set) => ({
  user: {
    id: '',
    name: '',
    email: '',
    isAuthenticated: false,
  },
  selectedState: 'Andhra Pradesh',
  boardCategory: 'STATE_BOARD',
  classGrade: 'Class 10',
  studentAge: 16,
  intermediateGroup: 'MPC',
  studyTrack: 'REGULAR_BOARD_MASTER',
  academicCalendarType: 'JUNE_TO_APRIL',
  activeSubject: 'Physics',
  preferredLanguage: 'English',
  academicYear: '2026-2027',
  liveClassPreferredMode: 'BOOK_VIEW',
  profileUpdatedAt: '2026-12-04T00:00:00.000Z',

  savedNotes: INITIAL_NOTES,
  savedPhotos: INITIAL_PHOTOS,
  officialTextbooks: [],

  currentDay: 1,
  roadmapDays: DEFAULT_ROADMAP_DAYS,

  activeQuizTier: 'ALL',
  currentQuestionIndex: 0,
  selectedAnswers: {},
  quizSubmitted: false,
  quizScore: 0,

  setUser: (userData) =>
    set((state) => ({
      user: userData ? { ...state.user, ...userData } : { id: '', name: '', email: '', isAuthenticated: false },
    })),
  setSelectedState: (selectedState) => set({ selectedState }),
  setBoardCategory: (boardCategory) => set({ boardCategory }),
  setClassGrade: (classGrade) =>
    set((state) => {
      const validSubjects = getSubjectsForClass(classGrade, state.intermediateGroup);
      const activeSubject = validSubjects.includes(state.activeSubject)
        ? state.activeSubject
        : validSubjects[0];
      return { classGrade, activeSubject };
    }),
  setStudentAge: (studentAge) => set({ studentAge }),
  setIntermediateGroup: (intermediateGroup) =>
    set((state) => {
      const validSubjects = getSubjectsForClass(state.classGrade, intermediateGroup);
      const activeSubject = validSubjects.includes(state.activeSubject)
        ? state.activeSubject
        : validSubjects[0];
      return { intermediateGroup, activeSubject };
    }),
  setStudyTrack: (studyTrack) => set({ studyTrack }),
  setAcademicCalendarType: (academicCalendarType) => set({ academicCalendarType }),
  setActiveSubject: (activeSubject) =>
    set({ activeSubject, profileUpdatedAt: new Date().toISOString() }),
  setPreferredLanguage: (preferredLanguage) =>
    set({ preferredLanguage, profileUpdatedAt: new Date().toISOString() }),
  setLiveClassPreferredMode: (liveClassPreferredMode) => set({ liveClassPreferredMode }),
  setAcademicContext: (context) =>
    set((state) => {
      const updatedState = context.state ?? state.selectedState;
      const updatedBoard = context.board ?? state.boardCategory;
      const updatedGrade = context.classGrade ?? state.classGrade;
      const updatedGroup = context.intermediateGroup ?? state.intermediateGroup;
      const updatedTrack = context.studyTrack ?? state.studyTrack;
      const updatedAge = context.studentAge ?? state.studentAge;
      const updatedCal = context.academicCalendarType ?? state.academicCalendarType;
      const updatedLang = context.preferredLanguage ?? state.preferredLanguage;

      const validSubjects = getSubjectsForClass(updatedGrade, updatedGroup);
      let updatedSubject = context.subject ?? state.activeSubject;
      if (!validSubjects.includes(updatedSubject)) {
        updatedSubject = validSubjects[0];
      }
      return {
        selectedState: updatedState,
        boardCategory: updatedBoard,
        classGrade: updatedGrade,
        intermediateGroup: updatedGroup,
        studyTrack: updatedTrack,
        studentAge: updatedAge,
        academicCalendarType: updatedCal,
        preferredLanguage: updatedLang,
        activeSubject: updatedSubject,
        profileUpdatedAt: new Date().toISOString(),
      };
    }),

  addNote: (newNote) =>
    set((state) => {
      const note: VaultNoteItem = {
        ...newNote,
        id: `note-${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return { savedNotes: [note, ...state.savedNotes] };
    }),

  updateNote: (id, updates) =>
    set((state) => ({
      savedNotes: state.savedNotes.map((n) =>
        n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n
      ),
    })),

  deleteNote: (id) =>
    set((state) => ({
      savedNotes: state.savedNotes.filter((n) => n.id !== id),
    })),

  addPhoto: (newPhoto) =>
    set((state) => {
      const photo: VaultPhotoItem = {
        ...newPhoto,
        id: `photo-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      return { savedPhotos: [photo, ...state.savedPhotos] };
    }),

  deletePhoto: (id) =>
    set((state) => ({
      savedPhotos: state.savedPhotos.filter((p) => p.id !== id),
    })),

  setCurrentDay: (currentDay) => set({ currentDay }),
  toggleDayCompletion: (dayNumber) =>
    set((state) => ({
      roadmapDays: state.roadmapDays.map((d) =>
        d.dayNumber === dayNumber ? { ...d, isCompleted: !d.isCompleted } : d
      ),
    })),
  setActiveQuizTier: (activeQuizTier) => set({ activeQuizTier }),
  selectQuizAnswer: (questionId, optionIndex) =>
    set((state) => ({
      selectedAnswers: { ...state.selectedAnswers, [questionId]: optionIndex },
    })),
  submitQuiz: (quizScore) => set({ quizSubmitted: true, quizScore }),
  resetQuiz: () =>
    set({
      selectedAnswers: {},
      quizSubmitted: false,
      quizScore: 0,
      currentQuestionIndex: 0,
    }),
    }),
    {
      name: 'smartedu-study-store',
    }
  )
);

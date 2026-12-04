import { create } from 'zustand';

export type FeatureKey =
  | 'live_class' // Live Class Workspace: Today's Lesson + Official Govt PDF + Verified YouTube + AI Tutor
  | 'syllabus'   // Book 1: Matte Harbor Blue (#3D6B88) - Live Syllabus & Web Notes
  | 'vault'      // Book 2: Matte Forest Sage (#4E876C) - Real Notes & Photo Vault
  | 'textbooks'  // Book 3: Matte Terracotta Clay (#C9644A) - Official Govt Textbook PDFs
  | 'roadmap'    // Book 4: Matte Amber Marigold (#D99B38) - AI Study Roadmap
  | 'exams'      // Book 5: Matte Berry Plum (#7E5A7B) - PYQ Exam Arena
  | 'voice';     // Book 6: Matte Teal Pine (#3B7A7A) - AI Voice Tutor & Translator

export type RobotEmotion =
  | 'idle'
  | 'curious'
  | 'excited'
  | 'speaking'
  | 'celebrating'
  | 'searching'
  | 'thinking'
  | 'reading'
  | 'talking'
  | 'IDLE_ALIVE'
  | 'ANTENNA_BOOP_TICKLE'
  | 'HEAD_TAP_HAPPY_SPIN'
  | 'HOVER_CURIOUS_PEEK'
  | 'BOOK_PAGE_WATCH'
  | 'THINKING_GENERATING'
  | 'SPEAKING_STREAMING'
  | 'CELEBRATE_DANCE'
  | 'LOGIN_WAVING_HELLO'
  | 'LOGIN_PASSWORD_SHY';

interface SpatialState {
  activeFeature: FeatureKey | null;
  hoveredBook: FeatureKey | null;
  robotEmotion: RobotEmotion;
  robotSpeech: string;
  isOpeningBook: boolean;
  reducedMotion: boolean;

  // Actions
  setActiveFeature: (feature: FeatureKey | null) => void;
  setHoveredBook: (feature: FeatureKey | null) => void;
  setRobotEmotion: (emotion: RobotEmotion) => void;
  setRobotSpeech: (speech: string) => void;
  setIsOpeningBook: (isOpening: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  resetToHub: () => void;
}

export const useSpatialStore = create<SpatialState>((set) => ({
  activeFeature: null,
  hoveredBook: null,
  robotEmotion: 'idle',
  robotSpeech: 'Hello! I am your AI Study Buddy! Pick any storybook card around me to start learning together!',
  isOpeningBook: false,
  reducedMotion: false,

  setActiveFeature: (feature) =>
    set({
      activeFeature: feature,
      robotEmotion: feature ? 'excited' : 'idle',
      robotSpeech: feature
        ? `Opening ${feature.toUpperCase()} module.`
        : 'Hello! I am your AI Study Buddy! Pick any storybook card around me to start learning together!',
    }),

  setHoveredBook: (feature) => {
    set((state) => {
      if (feature === state.hoveredBook) return state;

      let emotion: RobotEmotion = state.activeFeature ? 'excited' : 'idle';
      let speech = state.robotSpeech;

      if (feature) {
        emotion = 'curious';
        switch (feature) {
          case 'syllabus':
            speech = 'Checking current official board curriculum and chapter weightage breakdown.';
            break;
          case 'vault':
            speech = 'Open your personal study locker! Review your handwritten scans and notes side-by-side.';
            break;
          case 'textbooks':
            speech = 'Need official government books? Download authentic NCERT & SCERT PDFs with one click!';
            break;
          case 'roadmap':
            speech = 'Follow your structured daily plan! Master high-yield concepts day by day.';
            break;
          case 'exams':
            speech = "Ready to test your skills? Let's crush those 1M, 2M, 4M, and 8M board questions!";
            break;
          case 'voice':
            speech = 'Practice speaking and clarifying concepts out loud with me in English or your native tongue!';
            break;
        }
      } else if (!state.activeFeature) {
        speech = 'Hello! I am your AI Study Buddy! Pick any storybook card around me to start learning together!';
      }

      return {
        hoveredBook: feature,
        robotEmotion: emotion,
        robotSpeech: speech,
      };
    });
  },

  setRobotEmotion: (emotion) => set({ robotEmotion: emotion }),
  setRobotSpeech: (speech) => set({ robotSpeech: speech }),
  setIsOpeningBook: (isOpeningBook) => set({ isOpeningBook }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  resetToHub: () =>
    set({
      activeFeature: null,
      hoveredBook: null,
      robotEmotion: 'idle',
      robotSpeech: 'Welcome back to your 3D study room. Choose any open book to explore.',
      isOpeningBook: false,
    }),
}));

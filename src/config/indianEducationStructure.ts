// Indian Education Structure & Board Mapping Engine
// Supports CBSE, ICSE/ISC, and State Boards across all 28 States & 8 UTs
// Handles Class 1–12 vs. Intermediate (1st & 2nd Year), PUC (1st & 2nd PUC),
// Junior College (FYJC/SYJC), and post-10th streams (MPC, BiPC, MEC, CEC, HEC, PCMB, etc.)

export type BoardCategory = 'CBSE' | 'ICSE' | 'STATE_BOARD';

export type EducationStructureType =
  | 'INTERMEDIATE_AP_TG'       // Andhra Pradesh & Telangana: 1-10 SSC + Inter 1st & 2nd Year
  | 'INTERMEDIATE_HINDI'       // UP, Bihar, Jharkhand: 1-10 Matric + Inter 1st & 2nd Year
  | 'PUC_KARNATAKA'           // Karnataka: 1-10 SSLC + 1st & 2nd PUC
  | 'JUNIOR_COLLEGE_MH'       // Maharashtra: 1-10 SSC + FYJC (11th) & SYJC (12th HSC)
  | 'PLUS_TWO_KERALA'         // Kerala: 1-10 SSLC + Plus One & Plus Two
  | 'PLUS_TWO_ODISHA_ASSAM'   // Odisha & Assam: 1-10 + +2 1st & 2nd Year
  | 'STANDARD_1_TO_12';       // CBSE, ICSE, and standard Higher Secondary states

export type IntermediateGroup =
  | 'MPC'                     // Maths, Physics, Chemistry
  | 'BiPC'                    // Biology (Botany/Zoology), Physics, Chemistry
  | 'MEC'                     // Maths, Economics, Commerce
  | 'CEC'                     // Civics, Economics, Commerce
  | 'HEC'                     // History, Economics, Civics
  | 'PCMB'                    // Physics, Chemistry, Maths, Biology
  | 'PCMC'                    // Physics, Chemistry, Maths, Computer Science
  | 'COMMERCE_WITH_MATHS'     // CBSE/ISC Commerce + Maths
  | 'COMMERCE_WITHOUT_MATHS'  // CBSE/ISC Commerce
  | 'HUMANITIES_ARTS'         // CBSE/State Arts
  | 'VOCATIONAL'              // Vocational / Technical Streams
  | 'GENERAL';                // Classes 1-10 general stream

export type StudyTrack =
  | 'REGULAR_BOARD_MASTER'
  | 'ENGINEERING_COMPETITIVE'
  | 'MEDICAL_AGRICULTURE_COMPETITIVE'
  | 'COMMERCE_LAW_CA_PREP'
  | 'ARTS_CIVILS_FOUNDATION'
  | 'OLYMPIAD_SCHOLARSHIP_1_TO_10'
  | 'EXAM_CRASH_PYQ_REVISION';

export interface StudyTrackMeta {
  id: StudyTrack;
  title: string;
  tagline: string;
  badge: string;
  iconName: string;
  recommendedGroups?: IntermediateGroup[];
}

export const STUDY_TRACKS_META: Record<StudyTrack, StudyTrackMeta> = {
  REGULAR_BOARD_MASTER: {
    id: 'REGULAR_BOARD_MASTER',
    title: 'Regular Board Exam Mastery',
    tagline: 'Textbook chapter mastery, school homework help & board syllabus prep',
    badge: 'BOARD 100%',
    iconName: 'BookOpen',
  },
  ENGINEERING_COMPETITIVE: {
    id: 'ENGINEERING_COMPETITIVE',
    title: 'Intermediate + Engineering Entrance Prep',
    tagline: 'MPC / PCM focus + JEE Main, JEE Advanced, AP/TG EAPCET, KCET, MHT-CET',
    badge: 'JEE / EAPCET',
    iconName: 'Cpu',
    recommendedGroups: ['MPC', 'PCMB', 'PCMC'],
  },
  MEDICAL_AGRICULTURE_COMPETITIVE: {
    id: 'MEDICAL_AGRICULTURE_COMPETITIVE',
    title: 'Intermediate + Medical & Pharmacy Prep',
    tagline: 'BiPC / PCB focus + NEET UG, AP/TG EAPCET Agriculture & Pharmacy',
    badge: 'NEET / PHARMA',
    iconName: 'Dna',
    recommendedGroups: ['BiPC', 'PCMB'],
  },
  COMMERCE_LAW_CA_PREP: {
    id: 'COMMERCE_LAW_CA_PREP',
    title: 'Commerce, Management & Law Track',
    tagline: 'MEC / CEC focus + CA Foundation, CS, CLAT, CUET UG & IPMAT',
    badge: 'CA / CLAT / CUET',
    iconName: 'TrendingUp',
    recommendedGroups: ['MEC', 'CEC', 'COMMERCE_WITH_MATHS', 'COMMERCE_WITHOUT_MATHS'],
  },
  ARTS_CIVILS_FOUNDATION: {
    id: 'ARTS_CIVILS_FOUNDATION',
    title: 'Humanities & Civil Services Foundation',
    tagline: 'HEC / Arts focus + UPSC & State PSC foundation, CUET UG & Journalism',
    badge: 'CIVILS FOUNDATION',
    iconName: 'Scale',
    recommendedGroups: ['HEC', 'HUMANITIES_ARTS'],
  },
  OLYMPIAD_SCHOLARSHIP_1_TO_10: {
    id: 'OLYMPIAD_SCHOLARSHIP_1_TO_10',
    title: 'School Foundation & Olympiad Track (1–10)',
    tagline: 'IMO / NSO Science & Maths Olympiads, NMMS, NTSE, Sainik & Navodaya',
    badge: 'OLYMPIAD / SCHOLARSHIP',
    iconName: 'Trophy',
  },
  EXAM_CRASH_PYQ_REVISION: {
    id: 'EXAM_CRASH_PYQ_REVISION',
    title: 'Quick Exam Revision & PYQ Question Bank',
    tagline: '1M, 2M, 4M, 8M past-year high-yield questions & formula cheat sheets',
    badge: 'PYQ RAPID REVISION',
    iconName: 'Flame',
  },
};

export const ALL_INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Telangana',
  'Karnataka',
  'Tamil Nadu',
  'Maharashtra',
  'Kerala',
  'Uttar Pradesh',
  'Bihar',
  'West Bengal',
  'Gujarat',
  'Rajasthan',
  'Madhya Pradesh',
  'Odisha',
  'Jharkhand',
  'Assam',
  'Punjab',
  'Haryana',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Uttarakhand',
  'Himachal Pradesh',
  'Goa',
  'Jammu & Kashmir',
  'Tripura',
  'Meghalaya',
  'Manipur',
  'Nagaland',
  'Mizoram',
  'Sikkim',
  'Arunachal Pradesh',
  'Puducherry',
  'Chandigarh',
  'Andaman & Nicobar Islands',
  'Dadra & Nagar Haveli and Daman & Diu',
  'Ladakh',
  'Lakshadweep',
];

// Determine education structure for given state & board
export function getEducationStructureType(
  state: string,
  boardCategory: BoardCategory
): EducationStructureType {
  if (boardCategory === 'CBSE' || boardCategory === 'ICSE') {
    return 'STANDARD_1_TO_12';
  }

  // State Board specific structures
  if (state === 'Andhra Pradesh' || state === 'Telangana') {
    return 'INTERMEDIATE_AP_TG';
  }
  if (state === 'Uttar Pradesh' || state === 'Bihar' || state === 'Jharkhand') {
    return 'INTERMEDIATE_HINDI';
  }
  if (state === 'Karnataka') {
    return 'PUC_KARNATAKA';
  }
  if (state === 'Maharashtra') {
    return 'JUNIOR_COLLEGE_MH';
  }
  if (state === 'Kerala') {
    return 'PLUS_TWO_KERALA';
  }
  if (state === 'Odisha' || state === 'Assam') {
    return 'PLUS_TWO_ODISHA_ASSAM';
  }

  return 'STANDARD_1_TO_12';
}

// Get the exact list of level labels
export function getAvailableLevels(state: string, boardCategory: BoardCategory): string[] {
  const structure = getEducationStructureType(state, boardCategory);

  const classes1to10 = [
    'Class 1',
    'Class 2',
    'Class 3',
    'Class 4',
    'Class 5',
    'Class 6',
    'Class 7',
    'Class 8',
    'Class 9',
    'Class 10 (SSC / Matric)',
  ];

  switch (structure) {
    case 'INTERMEDIATE_AP_TG':
      return [...classes1to10, 'Intermediate 1st Year', 'Intermediate 2nd Year'];

    case 'INTERMEDIATE_HINDI':
      return [
        'Class 1',
        'Class 2',
        'Class 3',
        'Class 4',
        'Class 5',
        'Class 6',
        'Class 7',
        'Class 8',
        'Class 9',
        'Class 10 (Matric)',
        'Intermediate 1st Year (11th)',
        'Intermediate 2nd Year (12th)',
      ];

    case 'PUC_KARNATAKA':
      return [
        'Class 1',
        'Class 2',
        'Class 3',
        'Class 4',
        'Class 5',
        'Class 6',
        'Class 7',
        'Class 8',
        'Class 9',
        'Class 10 (SSLC)',
        '1st PUC',
        '2nd PUC',
      ];

    case 'JUNIOR_COLLEGE_MH':
      return [
        'Class 1',
        'Class 2',
        'Class 3',
        'Class 4',
        'Class 5',
        'Class 6',
        'Class 7',
        'Class 8',
        'Class 9',
        'Class 10 (SSC)',
        'FYJC (11th Junior College)',
        'SYJC (12th HSC)',
      ];

    case 'PLUS_TWO_KERALA':
      return [
        'Class 1',
        'Class 2',
        'Class 3',
        'Class 4',
        'Class 5',
        'Class 6',
        'Class 7',
        'Class 8',
        'Class 9',
        'Class 10 (SSLC)',
        'Plus One (+1)',
        'Plus Two (+2)',
      ];

    case 'PLUS_TWO_ODISHA_ASSAM':
      return [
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
        '+2 1st Year',
        '+2 2nd Year',
      ];

    case 'STANDARD_1_TO_12':
    default:
      return [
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
      ];
  }
}

// Check if a selected level is post-10th (Intermediate / +2 / PUC)
export function isPost10thLevel(level: string): boolean {
  if (!level) return false;
  const l = level.toLowerCase();
  return (
    l.includes('inter') ||
    l.includes('puc') ||
    l.includes('fyjc') ||
    l.includes('syjc') ||
    l.includes('plus') ||
    l.includes('+2') ||
    l.includes('class 11') ||
    l.includes('class 12')
  );
}

// Get stream options when post-10th level is selected
export interface StreamGroupOption {
  id: IntermediateGroup;
  title: string;
  tagline: string;
  subjects: string[];
}

export function getStreamOptions(
  state: string,
  boardCategory: BoardCategory,
  level: string
): StreamGroupOption[] {
  if (!isPost10thLevel(level)) {
    return [];
  }

  const structure = getEducationStructureType(state, boardCategory);

  if (structure === 'INTERMEDIATE_AP_TG') {
    return [
      {
        id: 'MPC',
        title: 'MPC (Mathematics, Physics, Chemistry)',
        tagline: 'Engineering & Tech pathway (Maths IA/IB, Physics, Chemistry)',
        subjects: ['Mathematics', 'Physics', 'Chemistry', 'English', 'Sanskrit/Telugu/Hindi'],
      },
      {
        id: 'BiPC',
        title: 'BiPC / BP (Biology, Physics, Chemistry)',
        tagline: 'Medical, Pharmacy & Agriculture (Botany, Zoology, Physics, Chemistry)',
        subjects: ['Botany', 'Zoology', 'Physics', 'Chemistry', 'English'],
      },
      {
        id: 'MEC',
        title: 'MEC (Mathematics, Economics, Commerce)',
        tagline: 'Finance, Banking, Analytics & CA foundation pathway',
        subjects: ['Mathematics', 'Economics', 'Commerce', 'Accountancy', 'English'],
      },
      {
        id: 'CEC',
        title: 'CEC (Civics, Economics, Commerce)',
        tagline: 'Business, Corporate Law, Management & Public Administration',
        subjects: ['Civics', 'Economics', 'Commerce', 'Accountancy', 'English'],
      },
      {
        id: 'HEC',
        title: 'HEC (History, Economics, Civics)',
        tagline: 'Civil Services, Law, Journalism, Humanities & Social Sciences',
        subjects: ['History', 'Economics', 'Civics', 'Public Administration', 'English'],
      },
      {
        id: 'VOCATIONAL',
        title: 'Vocational / Technical Streams',
        tagline: 'Computer Science, Paramedical, Agriculture & Engineering trades',
        subjects: ['Vocational Theory', 'Vocational Practicals', 'General Foundation', 'English'],
      },
    ];
  }

  if (structure === 'PUC_KARNATAKA') {
    return [
      {
        id: 'PCMB',
        title: 'PCMB (Physics, Chemistry, Maths, Biology)',
        tagline: 'Dual Science pathway for both JEE & NEET eligibility',
        subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Kannada/Hindi'],
      },
      {
        id: 'PCMC',
        title: 'PCMC (Physics, Chemistry, Maths, Computer Science)',
        tagline: 'Tech & Software Engineering focus for KCET & JEE',
        subjects: ['Physics', 'Chemistry', 'Mathematics', 'Computer Science', 'English'],
      },
      {
        id: 'MPC',
        title: 'PCME (Physics, Chemistry, Maths, Electronics)',
        tagline: 'Hardware, Electronics & Robotics Engineering pathway',
        subjects: ['Physics', 'Chemistry', 'Mathematics', 'Electronics', 'English'],
      },
      {
        id: 'CEC',
        title: 'CEBA (Commerce, Economics, Business, Accountancy)',
        tagline: 'Chartered Accountancy, Finance & Business Management',
        subjects: ['Accountancy', 'Business Studies', 'Economics', 'Basic Maths', 'English'],
      },
      {
        id: 'HEC',
        title: 'HEBA / HEPS (History, Economics, Political Science)',
        tagline: 'Law, UPSC Civils, Public Policy & Social Sciences',
        subjects: ['History', 'Economics', 'Political Science', 'Sociology', 'English'],
      },
    ];
  }

  // Default Standard CBSE / ICSE / State Board 11th & 12th
  return [
    {
      id: 'MPC',
      title: 'Science — MPC / PCM (Maths, Physics, Chemistry)',
      tagline: 'Engineering, Pure Sciences, Architecture & Technology track',
      subjects: ['Physics', 'Chemistry', 'Mathematics', 'Computer Science', 'English'],
    },
    {
      id: 'BiPC',
      title: 'Science — BiPC / PCB (Biology, Physics, Chemistry)',
      tagline: 'Medicine, Biotechnology, Nursing, Pharmacy & Life Sciences',
      subjects: ['Biology', 'Physics', 'Chemistry', 'Psychology', 'English'],
    },
    {
      id: 'PCMB',
      title: 'Science — PCMB (Physics, Chemistry, Maths, Biology)',
      tagline: 'Combined STEM pathway with maximum career versatility',
      subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English'],
    },
    {
      id: 'COMMERCE_WITH_MATHS',
      title: 'Commerce with Mathematics',
      tagline: 'Finance, Investment Banking, Actuarial Science, CA & Economics',
      subjects: ['Accountancy', 'Business Studies', 'Economics', 'Mathematics', 'English'],
    },
    {
      id: 'COMMERCE_WITHOUT_MATHS',
      title: 'Commerce without Mathematics (CEC)',
      tagline: 'Business Administration, Marketing, Management & Corporate Law',
      subjects: ['Accountancy', 'Business Studies', 'Economics', 'Informatics Practices', 'English'],
    },
    {
      id: 'HUMANITIES_ARTS',
      title: 'Humanities & Social Sciences (HEC / Arts)',
      tagline: 'History, Political Science, Psychology, Sociology & UPSC Civils',
      subjects: ['History', 'Political Science', 'Economics', 'Psychology', 'English'],
    },
  ];
}

// Smart Age-to-Grade Suggestion Helper
export function getSmartGradeSuggestion(
  age: number,
  state: string,
  boardCategory: BoardCategory
): { suggestedLevel: string; reasoning: string } {
  const structure = getEducationStructureType(state, boardCategory);

  if (age <= 5) return { suggestedLevel: 'Class 1', reasoning: 'Primary school foundation age' };
  if (age === 6) return { suggestedLevel: 'Class 1', reasoning: 'Standard Class 1 age' };
  if (age === 7) return { suggestedLevel: 'Class 2', reasoning: 'Standard Class 2 age' };
  if (age === 8) return { suggestedLevel: 'Class 3', reasoning: 'Standard Class 3 age' };
  if (age === 9) return { suggestedLevel: 'Class 4', reasoning: 'Standard Class 4 age' };
  if (age === 10) return { suggestedLevel: 'Class 5', reasoning: 'Upper primary foundation' };
  if (age === 11) return { suggestedLevel: 'Class 6', reasoning: 'Middle school initiation' };
  if (age === 12) return { suggestedLevel: 'Class 7', reasoning: 'Standard Class 7 age' };
  if (age === 13) return { suggestedLevel: 'Class 8', reasoning: 'Standard Class 8 age' };
  if (age === 14) return { suggestedLevel: 'Class 9', reasoning: 'High school board runway' };
  if (age === 15) {
    const sscLabel =
      structure === 'INTERMEDIATE_AP_TG'
        ? 'Class 10 (SSC / Matric)'
        : structure === 'PUC_KARNATAKA'
        ? 'Class 10 (SSLC)'
        : 'Class 10';
    return { suggestedLevel: sscLabel, reasoning: 'Board examination year' };
  }
  if (age === 16) {
    if (structure === 'INTERMEDIATE_AP_TG' || structure === 'INTERMEDIATE_HINDI') {
      return { suggestedLevel: 'Intermediate 1st Year', reasoning: 'First year of college stream' };
    }
    if (structure === 'PUC_KARNATAKA') {
      return { suggestedLevel: '1st PUC', reasoning: 'First year Pre-University Course' };
    }
    if (structure === 'JUNIOR_COLLEGE_MH') {
      return { suggestedLevel: 'FYJC (11th Junior College)', reasoning: 'First Year Junior College' };
    }
    return { suggestedLevel: 'Class 11', reasoning: 'Senior secondary beginning' };
  }
  if (age >= 17) {
    if (structure === 'INTERMEDIATE_AP_TG' || structure === 'INTERMEDIATE_HINDI') {
      return { suggestedLevel: 'Intermediate 2nd Year', reasoning: 'Final board & entrance year' };
    }
    if (structure === 'PUC_KARNATAKA') {
      return { suggestedLevel: '2nd PUC', reasoning: 'Final Pre-University examination' };
    }
    if (structure === 'JUNIOR_COLLEGE_MH') {
      return { suggestedLevel: 'SYJC (12th HSC)', reasoning: 'HSC Board & entrance examination' };
    }
    return { suggestedLevel: 'Class 12', reasoning: 'Final senior secondary board year' };
  }

  return { suggestedLevel: 'Class 10', reasoning: 'Standard secondary education level' };
}

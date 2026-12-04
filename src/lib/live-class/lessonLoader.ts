import { MASTER_CURRICULUM_LESSONS, ChapterLessonItem } from '@/data/masterIndiaSyllabusAndNotes';
import { getSubjectsForClass } from '@/store/useStudyStore';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';
import type { IntermediateGroup } from '@/config/indianEducationStructure';

export interface NormalizedAcademicProfile {
  state: string;
  board: string;
  classLevel: string;
  numericGrade: number;
  stream: string;
  subject: string;
  curriculumClassKey: string;
}

export interface TodayLessonItem {
  id: string;
  subject: string;
  normalizedSubject: string;
  chapterNumber: number;
  chapterTitle: string;
  unitTitle: string;
  microTopics: string[];
  keyFormulas: string[];
  isCompleted: boolean;
}

const SUBJECT_ALIAS_MAP: Record<string, string> = {
  maths: 'Mathematics',
  math: 'Mathematics',
  mathematics: 'Mathematics',
  'math i': 'Mathematics',
  'mathematics ia': 'Mathematics',
  'mathematics ib': 'Mathematics',
  evs: 'Environmental Studies',
  'environmental studies': 'Environmental Studies',
  'general science': 'Science',
  science: 'Science',
  physics: 'Physics',
  'physical science': 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  'biological science': 'Biology',
  'natural science': 'Biology',
  botany: 'Botany',
  zoology: 'Zoology',
  'social studies': 'Social Studies',
  'social science': 'Social Studies',
  social: 'Social Studies',
  english: 'English',
  'computer science': 'Computer Science',
  cs: 'Computer Science',
  economics: 'Economics',
  accountancy: 'Accountancy',
  commerce: 'Commerce',
  history: 'History',
  civics: 'Civics',
  'political science': 'Political Science',
};

const BOARD_ALIAS_MAP: Record<string, string> = {
  cbse: 'CBSE',
  icse: 'ICSE',
  isc: 'ICSE',
  cisce: 'ICSE',
  state_board: 'State Board',
  'state board': 'State Board',
  scert: 'State Board',
  'scert ap': 'State Board',
  bseap: 'State Board',
  bieap: 'State Board',
  tsbie: 'State Board',
  tgbie: 'State Board',
  upmsp: 'State Board',
  bseb: 'State Board',
  kseab: 'State Board',
  wbbse: 'State Board',
  msbshse: 'State Board',
};

export function normalizeSubjectName(subject: string): string {
  const clean = (subject || 'Science').trim();
  const key = clean.toLowerCase();
  if (SUBJECT_ALIAS_MAP[key]) return SUBJECT_ALIAS_MAP[key];
  return clean;
}

export function normalizeBoardName(board: string): string {
  const clean = (board || 'CBSE').trim();
  const key = clean.toLowerCase();
  if (BOARD_ALIAS_MAP[key]) return BOARD_ALIAS_MAP[key];
  if (key.includes('scert') || key.includes('state')) return 'State Board';
  if (key.includes('icse') || key.includes('isc') || key.includes('cisce')) return 'ICSE';
  if (key.includes('cbse') || key.includes('ncert')) return 'CBSE';
  return clean;
}

export function normalizeClassGrade(classLevel: string): {
  label: string;
  numericGrade: number;
  curriculumKey: string;
} {
  const clean = (classLevel || 'Class 10').trim();
  const lower = clean.toLowerCase();

  if (
    lower.includes('inter') &&
    (lower.includes('1') || lower.includes('first') || lower.includes('xi'))
  ) {
    return {
      label: 'Intermediate 1st Year',
      numericGrade: 11,
      curriculumKey: 'Intermediate 1st Year',
    };
  }
  if (
    lower.includes('inter') &&
    (lower.includes('2') || lower.includes('second') || lower.includes('xii'))
  ) {
    return {
      label: 'Intermediate 2nd Year',
      numericGrade: 12,
      curriculumKey: 'Intermediate 1st Year',
    };
  }
  if (lower.includes('1st puc') || lower.includes('plus one') || lower.includes('fyjc')) {
    return { label: clean, numericGrade: 11, curriculumKey: 'Intermediate 1st Year' };
  }
  if (lower.includes('2nd puc') || lower.includes('plus two') || lower.includes('syjc')) {
    return { label: clean, numericGrade: 12, curriculumKey: 'Intermediate 1st Year' };
  }

  const numMatch = clean.match(/\b(1[0-2]|[1-9])\b/);
  const numericGrade = numMatch ? parseInt(numMatch[1], 10) : 10;
  const label = `Class ${numericGrade}`;

  const curriculumKey = MASTER_CURRICULUM_LESSONS[clean]
    ? clean
    : MASTER_CURRICULUM_LESSONS[label]
    ? label
    : numericGrade >= 11
    ? 'Intermediate 1st Year'
    : 'Class 10';

  return { label, numericGrade, curriculumKey };
}

export function normalizeStudentAcademicProfile(input: {
  state?: string;
  board?: string;
  classLevel?: string;
  stream?: string;
  subject?: string;
}): NormalizedAcademicProfile {
  const state = (input.state || 'Andhra Pradesh').trim();
  const board = normalizeBoardName(input.board || 'CBSE');
  const classInfo = normalizeClassGrade(input.classLevel || 'Class 10');
  const stream = (input.stream || (classInfo.numericGrade >= 11 ? 'MPC' : 'GENERAL')).trim();
  const subject = normalizeSubjectName(input.subject || 'Science');

  return {
    state,
    board,
    classLevel: classInfo.label,
    numericGrade: classInfo.numericGrade,
    stream,
    subject,
    curriculumClassKey: classInfo.curriculumKey,
  };
}

/**
 * Cleans literal escaped newlines (\n), tabs (\t), and broken HTML entities
 * without breaking valid Markdown headings, tables, lists, or KaTeX math macros (\neq, \times, \text, \theta, \right).
 */
export function normalizeMarkdownText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';

  let cleaned = raw.replace(/\r\n/g, '\n');

  // Protect LaTeX commands starting with \n, \r, or \t before unescaping literal \n / \t
  const latexMacroRe =
    /\\(n(?:eq|abla|u|ot|atural|ewline|less|gtr|mid|parallel|i|eqv)|t(?:ext[a-z]*|imes|heta|an|au|o|riangle|ilde|op|hick|iny|frac)|r(?:ight[a-z]*|ho|angle|ceil|floor|m|arrow))\b/g;

  const placeholders: string[] = [];
  cleaned = cleaned.replace(latexMacroRe, (match) => {
    const token = `__LATEX_MACRO_${placeholders.length}__`;
    placeholders.push(match);
    return token;
  });

  cleaned = cleaned
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '  ');

  // Restore protected LaTeX macros verbatim
  cleaned = cleaned.replace(/__LATEX_MACRO_(\d+)__/g, (_, idxStr) => {
    return placeholders[Number(idxStr)] ?? '';
  });

  // Remove accidental wrapping code fences around full markdown documents
  const fenced = cleaned.trim().match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i);
  if (fenced) {
    cleaned = fenced[1];
  }

  // Decode common HTML entities cleanly
  cleaned = cleaned
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');

  // Normalize excessive consecutive blank lines (keep max 2)
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim();
  return cleaned;
}

/**
 * Finds curriculum chapters matching subject aliases safely across Grades 1-12 and Inter/PUC.
 */
function lookupChaptersForSubject(
  curriculumClassKey: string,
  subject: string
): ChapterLessonItem[] {
  const normalizedSubj = normalizeSubjectName(subject);
  const classBucket =
    MASTER_CURRICULUM_LESSONS[curriculumClassKey] || MASTER_CURRICULUM_LESSONS['Class 10'] || {};

  const direct =
    classBucket[subject] ||
    classBucket[normalizedSubj] ||
    MASTER_CURRICULUM_LESSONS['Class 10']?.[normalizedSubj] ||
    MASTER_CURRICULUM_LESSONS['Intermediate 1st Year']?.[normalizedSubj];

  if (direct && direct.length > 0) return direct;

  if (normalizedSubj === 'Science' || normalizedSubj === 'Environmental Studies') {
    const physics = MASTER_CURRICULUM_LESSONS['Class 10']?.['Physics'] || [];
    const chem = MASTER_CURRICULUM_LESSONS['Class 10']?.['Chemistry'] || [];
    const bio = MASTER_CURRICULUM_LESSONS['Class 10']?.['Biology'] || [];
    return [...chem.slice(0, 2), ...bio.slice(0, 2), ...physics.slice(0, 2)];
  }

  if (normalizedSubj === 'Botany' || normalizedSubj === 'Zoology') {
    return MASTER_CURRICULUM_LESSONS['Class 10']?.['Biology'] || [];
  }

  return [];
}

/**
 * Deterministically resolves today's scheduled lessons for the Live Class workspace.
 */
export function resolveTodayScheduledLessons(input: {
  selectedState: string;
  boardCategory: string;
  classGrade: string;
  intermediateGroup: IntermediateGroup;
  activeSubject: string;
}): TodayLessonItem[] {
  const profile = normalizeStudentAcademicProfile({
    state: input.selectedState,
    board: input.boardCategory,
    classLevel: input.classGrade,
    stream: input.intermediateGroup,
    subject: input.activeSubject,
  });

  const subjects = getSubjectsForClass(input.classGrade, input.intermediateGroup);
  const orderedSubjects = [
    input.activeSubject,
    ...subjects.filter((s) => s !== input.activeSubject),
  ].slice(0, 3);

  return orderedSubjects.map((subj, idx) => {
    const normalizedSubj = normalizeSubjectName(subj);
    const weekly = memoryEngine.getWeeklySchedule(normalizedSubj, profile.curriculumClassKey, 0);
    const todayPlan = weekly.find((d) => d.isToday) || weekly[0];
    const catalog = lookupChaptersForSubject(profile.curriculumClassKey, subj);

    const isGenericFallbackTitle =
      !todayPlan?.chapterTitle ||
      todayPlan.chapterTitle.includes('Foundations and First Principles');

    const matched =
      (!isGenericFallbackTitle &&
        catalog.find(
          (l) => l.title.toLowerCase().trim() === todayPlan.chapterTitle.toLowerCase().trim()
        )) ||
      catalog[idx % Math.max(catalog.length, 1)] ||
      catalog[0];

    const chapterTitle =
      (!isGenericFallbackTitle && todayPlan?.chapterTitle) ||
      matched?.title ||
      `${normalizedSubj} Core Chapter ${idx + 1}`;

    const microTopics =
      todayPlan?.microTopics &&
      todayPlan.microTopics.length > 0 &&
      !todayPlan.microTopics.includes('Core Laws')
        ? todayPlan.microTopics
        : matched?.subtopics || [`Core Principles of ${chapterTitle}`];

    return {
      id: `lesson_${normalizedSubj.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${idx}`,
      subject: subj,
      normalizedSubject: normalizedSubj,
      chapterNumber: matched?.chapterNumber || matched?.lessonNumber || idx + 1,
      chapterTitle,
      unitTitle:
        matched?.unitTitle || `${profile.board} • ${profile.classLevel} (${profile.state})`,
      microTopics,
      keyFormulas: matched?.keyFormulas || [],
      isCompleted: Boolean(todayPlan?.isCompleted),
    };
  });
}

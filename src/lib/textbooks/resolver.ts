import {
  buildTextbookCacheKey,
  fetchVerifiedGovernmentPdf,
  readCachedOfficialPdf,
} from '@/lib/textbooks/fetcher';
import { AUTHORIZED_STATE_EDUCATION_PORTALS } from '@/services/officialSourceService';

export interface TextbookResolveInput {
  state: string;
  board: string;
  classLevel: string;
  stream?: string;
  subject: string;
  chapterNumber?: number;
  chapterTitle?: string;
  medium?: string;
}

export interface ResolvedTextbookResult {
  id: string;
  title: string;
  board: string;
  state: string;
  classLevel: string;
  subject: string;
  chapter: string;
  issuingAuthority: string;
  officialPortalUrl: string;
  officialSourceUrl: string | null;
  streamUrl: string | null;
  downloadUrl: string | null;
  byteSize?: number;
  sourceStatus: 'live' | 'cached' | 'unavailable';
  verifiedAt: string;
  attemptedSources?: string[];
  errorMessage?: string;
}

const SUBJECT_ALIASES: Record<string, string> = {
  maths: 'Mathematics',
  math: 'Mathematics',
  mathematics: 'Mathematics',
  evs: 'Science',
  'environmental studies': 'Science',
  'general science': 'Science',
  'physical science': 'Physics',
  'natural science': 'Biology',
  botany: 'Biology',
  zoology: 'Biology',
  'social studies': 'Social Science',
  social: 'Social Science',
  civics: 'Social Science',
  'political science': 'Social Science',
  commerce: 'Accountancy',
  'business studies': 'Economics',
};

function normalizeSubjectForNcert(subject: string): string {
  const clean = (subject || 'Science').trim();
  const lower = clean.toLowerCase();
  if (SUBJECT_ALIASES[lower]) return SUBJECT_ALIASES[lower];
  return clean;
}

/**
 * Deterministic official NCERT chapter PDF book-code table (Class 6-12).
 * Pattern: https://ncert.nic.in/textbook/pdf/{bookCode}{chapterNN}.pdf
 */
const NCERT_BOOK_CODES: Record<string, Record<string, { code: string; title: string }>> = {
  'Class 12': {
    Physics: { code: 'leph1', title: 'NCERT Class 12 Physics Part 1' },
    Chemistry: { code: 'lech1', title: 'NCERT Class 12 Chemistry Part 1' },
    Mathematics: { code: 'lemh1', title: 'NCERT Class 12 Mathematics Part 1' },
    Biology: { code: 'lebo1', title: 'NCERT Class 12 Biology' },
    English: { code: 'lefl1', title: 'NCERT Class 12 Flamingo English' },
    Economics: { code: 'leec1', title: 'NCERT Class 12 Macroeconomics' },
    Accountancy: { code: 'leac1', title: 'NCERT Class 12 Accountancy Part 1' },
    History: { code: 'lehs1', title: 'NCERT Class 12 Themes in Indian History' },
  },
  'Class 11': {
    Physics: { code: 'keph1', title: 'NCERT Class 11 Physics Part 1' },
    Chemistry: { code: 'kech1', title: 'NCERT Class 11 Chemistry Part 1' },
    Mathematics: { code: 'kemh1', title: 'NCERT Class 11 Mathematics' },
    Biology: { code: 'kebo1', title: 'NCERT Class 11 Biology' },
    English: { code: 'kehb1', title: 'NCERT Class 11 Hornbill English' },
    Economics: { code: 'keec1', title: 'NCERT Class 11 Indian Economic Development' },
  },
  'Class 10': {
    Science: { code: 'jesc1', title: 'NCERT Class 10 Science' },
    Physics: { code: 'jesc1', title: 'NCERT Class 10 Science (Physics Chapters)' },
    Chemistry: { code: 'jesc1', title: 'NCERT Class 10 Science (Chemistry Chapters)' },
    Biology: { code: 'jesc1', title: 'NCERT Class 10 Science (Biology Chapters)' },
    Mathematics: { code: 'jemh1', title: 'NCERT Class 10 Mathematics' },
    'Social Science': { code: 'jess1', title: 'NCERT Class 10 India and the Contemporary World II' },
    English: { code: 'jeff1', title: 'NCERT Class 10 First Flight English' },
  },
  'Class 9': {
    Science: { code: 'iesc1', title: 'NCERT Class 9 Science' },
    Physics: { code: 'iesc1', title: 'NCERT Class 9 Science' },
    Chemistry: { code: 'iesc1', title: 'NCERT Class 9 Science' },
    Biology: { code: 'iesc1', title: 'NCERT Class 9 Science' },
    Mathematics: { code: 'iemh1', title: 'NCERT Class 9 Mathematics' },
    English: { code: 'iebe1', title: 'NCERT Class 9 Beehive English' },
  },
  'Class 8': {
    Science: { code: 'hesc1', title: 'NCERT Class 8 Science' },
    Mathematics: { code: 'hemh1', title: 'NCERT Class 8 Mathematics' },
    English: { code: 'hehd1', title: 'NCERT Class 8 Honeydew English' },
  },
  'Class 7': {
    Science: { code: 'gesc1', title: 'NCERT Class 7 Science' },
    Mathematics: { code: 'gemh1', title: 'NCERT Class 7 Mathematics' },
  },
  'Class 6': {
    Science: { code: 'fecu1', title: 'NCERT Class 6 Curiosity Science' },
    Mathematics: { code: 'fegp1', title: 'NCERT Class 6 Ganita Prakash' },
  },
};

function normalizeClassToNcertGrade(classLevel: string): string {
  const lower = classLevel.toLowerCase();
  if (lower.includes('inter') && lower.includes('1')) return 'Class 11';
  if (lower.includes('inter') && lower.includes('2')) return 'Class 12';
  if (lower.includes('1st puc') || lower.includes('plus one') || lower.includes('fyjc')) return 'Class 11';
  if (lower.includes('2nd puc') || lower.includes('plus two') || lower.includes('syjc')) return 'Class 12';
  const numMatch = classLevel.match(/\b(1[0-2]|[1-9])\b/);
  if (numMatch) {
    const n = parseInt(numMatch[1], 10);
    return n >= 6 ? `Class ${n}` : 'Class 6';
  }
  return 'Class 10';
}

function buildNcertChapterNumber(subject: string, classKey: string, chapterNumber?: number): string {
  if (chapterNumber && chapterNumber >= 1 && chapterNumber <= 16) {
    // For combined Class 9/10 Science, offset chapter numbers cleanly when subject is Chemistry/Biology/Physics
    if (classKey === 'Class 10') {
      const lower = subject.toLowerCase();
      if (lower.includes('physics') && chapterNumber <= 4) {
        return String(chapterNumber + 8).padStart(2, '0'); // Ch 9..12 in jesc1
      }
      if (lower.includes('biology') && chapterNumber <= 5) {
        return String(chapterNumber + 4).padStart(2, '0'); // Ch 5..9 in jesc1
      }
    }
    return String(chapterNumber).padStart(2, '0');
  }
  if (classKey === 'Class 10') {
    const lower = subject.toLowerCase();
    if (lower.includes('physics')) return '09';
    if (lower.includes('biology')) return '05';
  }
  return '01';
}

async function searchDikshaPdfs(input: TextbookResolveInput): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://diksha.gov.in/api/content/v1/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 Chrome/124.0.0.0',
      },
      body: JSON.stringify({
        request: {
          filters: {
            contentType: ['TextBook'],
            mimeType: ['application/pdf'],
            subject: [input.subject],
            status: ['Live'],
          },
          query: `${input.classLevel} ${input.subject} ${input.chapterTitle || ''}`.trim(),
          limit: 5,
        },
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = await res.json();
    const contents = data?.result?.content || [];
    const urls: string[] = [];
    for (const c of contents) {
      const artifactUrl = c?.artifactUrl || c?.downloadUrl;
      if (typeof artifactUrl === 'string' && artifactUrl.endsWith('.pdf')) {
        urls.push(artifactUrl);
      }
    }
    return urls;
  } catch {
    return [];
  }
}

export async function resolveOfficialTextbook(
  input: TextbookResolveInput
): Promise<ResolvedTextbookResult> {
  const ncertGrade = normalizeClassToNcertGrade(input.classLevel);
  const normalizedSubject = normalizeSubjectForNcert(input.subject);
  const gradeMap = NCERT_BOOK_CODES[ncertGrade] || NCERT_BOOK_CODES['Class 10'];

  const matchedSubjectKey =
    Object.keys(gradeMap).find((k) => k.toLowerCase() === input.subject.toLowerCase()) ||
    Object.keys(gradeMap).find((k) => k.toLowerCase() === normalizedSubject.toLowerCase()) ||
    Object.keys(gradeMap).find((k) => normalizedSubject.toLowerCase().includes(k.toLowerCase())) ||
    Object.keys(gradeMap)[0];

  const ncertEntry = gradeMap[matchedSubjectKey] || {
    code: 'jesc1',
    title: `NCERT ${ncertGrade} ${input.subject}`,
  };
  const chapNN = buildNcertChapterNumber(input.subject, ncertGrade, input.chapterNumber);
  const ncertChapterUrl = `https://ncert.nic.in/textbook/pdf/${ncertEntry.code}${chapNN}.pdf`;
  const ncertCh1FallbackUrl = `https://ncert.nic.in/textbook/pdf/${ncertEntry.code}01.pdf`;

  const statePortal = AUTHORIZED_STATE_EDUCATION_PORTALS[input.state];
  const officialPortalUrl =
    input.board === 'ICSE'
      ? 'https://www.cisce.org/regulations-and-syllabuses/'
      : input.board === 'STATE_BOARD' && statePortal?.textbookPortal
      ? statePortal.textbookPortal
      : 'https://ncert.nic.in/textbook.php';

  const issuingAuthority =
    input.board === 'STATE_BOARD' && statePortal
      ? `${statePortal.authority} (NCERT-Aligned Curriculum)`
      : input.board === 'ICSE'
      ? 'Council for the Indian School Certificate Examinations (CISCE) / NCERT Core Reference'
      : 'National Council of Educational Research and Training (NCERT)';

  const cacheKey = buildTextbookCacheKey({
    board: input.board,
    state: input.state,
    classLevel: input.classLevel,
    subject: input.subject,
    chapterKey: `ch_${chapNN}`,
  });

  const chapterLabel = input.chapterTitle
    ? `Chapter ${parseInt(chapNN, 10)}: ${input.chapterTitle}`
    : `Chapter ${parseInt(chapNN, 10)}`;

  // 1. Check verified cached mirror FIRST so repeat loads return immediately (< 15ms)
  const cachedImmediate = await readCachedOfficialPdf(cacheKey);
  if (cachedImmediate) {
    const safeUrl = cachedImmediate.sourceUrl.startsWith('http')
      ? cachedImmediate.sourceUrl
      : ncertChapterUrl;
    const streamUrl = `/api/textbooks/stream?cacheKey=${encodeURIComponent(
      cacheKey
    )}&url=${encodeURIComponent(safeUrl)}&title=${encodeURIComponent(
      `${ncertEntry.title} - ${chapterLabel}`
    )}`;
    return {
      id: `${ncertEntry.code}_${chapNN}`,
      title: `${ncertEntry.title} (${chapterLabel})`,
      board: input.board,
      state: input.state,
      classLevel: input.classLevel,
      subject: input.subject,
      chapter: chapterLabel,
      issuingAuthority,
      officialPortalUrl,
      officialSourceUrl: safeUrl,
      streamUrl,
      downloadUrl: `${streamUrl}&download=1`,
      byteSize: cachedImmediate.buffer.byteLength,
      sourceStatus: 'cached',
      verifiedAt: cachedImmediate.verifiedAt,
      attemptedSources: [safeUrl],
    };
  }

  const candidateUrls: string[] = [ncertChapterUrl];
  if (ncertCh1FallbackUrl !== ncertChapterUrl) {
    candidateUrls.push(ncertCh1FallbackUrl);
  }

  // Try DIKSHA public content search for dynamic discovery
  const dikshaUrls = await searchDikshaPdfs(input);
  for (const dUrl of dikshaUrls) {
    if (!candidateUrls.includes(dUrl)) candidateUrls.push(dUrl);
  }

  // 2. Verify and download from live government portals if not yet cached
  const attemptedSources: string[] = [];
  let lastErrMsg = '';
  for (const url of candidateUrls) {
    attemptedSources.push(url);
    try {
      const fetched = await fetchVerifiedGovernmentPdf(url, cacheKey);
      const safeUrl = fetched.sourceUrl.startsWith('http') ? fetched.sourceUrl : url;
      const streamUrl = `/api/textbooks/stream?url=${encodeURIComponent(
        safeUrl
      )}&cacheKey=${encodeURIComponent(cacheKey)}&title=${encodeURIComponent(
        `${ncertEntry.title} - ${chapterLabel}`
      )}`;
      const downloadUrl = `${streamUrl}&download=1`;

      return {
        id: `${ncertEntry.code}_${chapNN}`,
        title: `${ncertEntry.title} (${chapterLabel})`,
        board: input.board,
        state: input.state,
        classLevel: input.classLevel,
        subject: input.subject,
        chapter: chapterLabel,
        issuingAuthority,
        officialPortalUrl,
        officialSourceUrl: safeUrl,
        streamUrl,
        downloadUrl,
        byteSize: fetched.buffer.byteLength,
        sourceStatus: fetched.sourceStatus,
        verifiedAt: fetched.verifiedAt,
        attemptedSources,
      };
    } catch (err: any) {
      lastErrMsg = err?.message || 'Government portal fetch failed';
    }
  }

  return {
    id: `${ncertEntry.code}_${chapNN}`,
    title: `${ncertEntry.title} (${chapterLabel})`,
    board: input.board,
    state: input.state,
    classLevel: input.classLevel,
    subject: input.subject,
    chapter: chapterLabel,
    issuingAuthority,
    officialPortalUrl,
    officialSourceUrl: ncertChapterUrl,
    streamUrl: null,
    downloadUrl: null,
    sourceStatus: 'unavailable',
    verifiedAt: new Date().toISOString(),
    attemptedSources,
    errorMessage: lastErrMsg || 'Official government portal temporarily unreachable.',
  };
}

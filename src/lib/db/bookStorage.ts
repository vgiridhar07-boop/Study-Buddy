import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { EducationBoard, LocalBookRecord } from '@/types/education';
import { toStateCode } from '@/data/govtTextbookPortals';

const DB_NAME = 'smartedu_books_db';
const DB_VERSION = 1;
const MAX_BOOK_BYTES = 150 * 1024 * 1024; // 150 MB safety cap

interface SmartEduBooksDB extends DBSchema {
  books_meta: {
    key: string;
    value: LocalBookRecord;
    indexes: {
      by_subject: string;
      by_board_class: [string, string];
    };
  };
  books_blobs: {
    key: string;
    value: { id: string; blob: Blob };
  };
  books_text: {
    key: string;
    value: { id: string; pages: Record<number, string> };
  };
}

let dbPromise: Promise<IDBPDatabase<SmartEduBooksDB>> | null = null;

function getDb(): Promise<IDBPDatabase<SmartEduBooksDB>> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.reject(new Error('IndexedDB is unavailable in this environment.'));
  }
  if (!dbPromise) {
    dbPromise = openDB<SmartEduBooksDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('books_meta')) {
          const metaStore = db.createObjectStore('books_meta', { keyPath: 'id' });
          metaStore.createIndex('by_subject', 'subject', { unique: false });
          metaStore.createIndex('by_board_class', ['board', 'classLevel'], { unique: false });
        }
        if (!db.objectStoreNames.contains('books_blobs')) {
          db.createObjectStore('books_blobs', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('books_text')) {
          db.createObjectStore('books_text', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Validates exact %PDF- magic bytes (0x25 0x50 0x44 0x46 0x2D) client-side before storing.
 */
export async function validatePdfMagicBytes(file: File | Blob): Promise<{
  valid: boolean;
  error?: string;
}> {
  if (!file || file.size < 100) {
    return {
      valid: false,
      error:
        "This file is empty or incomplete. Please re-download the textbook PDF from the official portal.",
    };
  }
  if (file.size > MAX_BOOK_BYTES) {
    return {
      valid: false,
      error: `File exceeds the 150 MB local browser limit (${(file.size / (1024 * 1024)).toFixed(
        1
      )} MB). Please split or import a chapter PDF.`,
    };
  }

  const headerSlice = await file.slice(0, 5).arrayBuffer();
  const bytes = new Uint8Array(headerSlice);
  const isPdf =
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d;   // -

  if (!isPdf) {
    return {
      valid: false,
      error:
        "This file doesn't appear to be a valid PDF (the government portal may have returned a web page). Please re-download the PDF and try again.",
    };
  }

  return { valid: true };
}

export interface StorageEstimateInfo {
  usageBytes: number;
  quotaBytes: number;
  availableBytes: number;
  lowSpaceWarning: string | null;
}

export async function estimateBrowserStorage(incomingBytes = 0): Promise<StorageEstimateInfo> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return {
      usageBytes: 0,
      quotaBytes: 0,
      availableBytes: Number.MAX_SAFE_INTEGER,
      lowSpaceWarning: null,
    };
  }

  try {
    const est = await navigator.storage.estimate();
    const usageBytes = est.usage ?? 0;
    const quotaBytes = est.quota ?? 0;
    const availableBytes = Math.max(0, quotaBytes - usageBytes);

    let lowSpaceWarning: string | null = null;
    if (quotaBytes > 0) {
      if (incomingBytes > 0 && availableBytes < incomingBytes + 10 * 1024 * 1024) {
        lowSpaceWarning = `Browser storage quota is nearly full (${Math.round(
          availableBytes / (1024 * 1024)
        )} MB left). Free space by removing unused books.`;
      } else if (availableBytes < 100 * 1024 * 1024) {
        lowSpaceWarning = `Low browser storage remaining (${Math.round(
          availableBytes / (1024 * 1024)
        )} MB available).`;
      }
    }

    return { usageBytes, quotaBytes, availableBytes, lowSpaceWarning };
  } catch {
    return {
      usageBytes: 0,
      quotaBytes: 0,
      availableBytes: Number.MAX_SAFE_INTEGER,
      lowSpaceWarning: null,
    };
  }
}

export async function getConfiguredPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  if (typeof window !== 'undefined') {
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }
  return pdfjs;
}

/**
 * Non-blocking background pass using local pdfjs-dist worker to compute pageCount
 * and extract searchable text snippets per page into books_text.
 */
export async function indexBookTextInBackground(bookId: string, blob: Blob): Promise<void> {
  let loadingTask: Awaited<ReturnType<typeof getConfiguredPdfJs>>['getDocument'] extends (...args: any[]) => infer R ? R | null : null = null;
  try {
    const pdfjs = await getConfiguredPdfJs();
    const data = new Uint8Array(await blob.arrayBuffer());
    loadingTask = pdfjs.getDocument({ data });
    const pdf = await loadingTask.promise;

    try {
      const totalPages = pdf.numPages;
      const pages: Record<number, string> = {};
      // Extract page-by-page cleanly without allocating canvases
      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (pageText) {
          pages[pageNum] = pageText;
        }
        page.cleanup();
      }

      const db = await getDb();
      await db.put('books_text', { id: bookId, pages });

      const existingMeta = await db.get('books_meta', bookId);
      if (existingMeta) {
        await db.put('books_meta', {
          ...existingMeta,
          pageCount: totalPages,
          indexedPagesCount: Object.keys(pages).length,
        });
      }
    } finally {
      await pdf.cleanup();
      await loadingTask?.destroy();
    }
  } catch (err) {
    console.warn('[BookStorage] Background PDF indexing note:', err);
  }
}

export function cleanBookTitleFromFilename(fileName: string): string {
  return (fileName || 'Official Textbook')
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function importBookPdf(params: {
  file: File;
  userId?: string;
  title?: string;
  board: EducationBoard;
  stateName: string;
  classLevel: string;
  subject: string;
  medium: string;
  chapterRange?: string;
  sourcePortalId?: string;
}): Promise<LocalBookRecord> {
  const magicCheck = await validatePdfMagicBytes(params.file);
  if (!magicCheck.valid) {
    throw new Error(magicCheck.error || 'Invalid PDF file.');
  }

  const quotaInfo = await estimateBrowserStorage(params.file.size);
  if (
    quotaInfo.quotaBytes > 0 &&
    quotaInfo.availableBytes < params.file.size
  ) {
    throw new Error(
      quotaInfo.lowSpaceWarning || 'Not enough local browser storage quota to import this PDF.'
    );
  }

  const db = await getDb();
  const id = `book_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Detect pageCount cleanly if quick, otherwise background indexer updates it
  let initialPageCount = 0;
  try {
    const pdfjs = await getConfiguredPdfJs();
    const buf = new Uint8Array(await params.file.arrayBuffer());
    const task = pdfjs.getDocument({ data: buf });
    const doc = await task.promise;
    initialPageCount = doc.numPages;
    await doc.cleanup();
    await task.destroy();
  } catch {
    initialPageCount = 0;
  }

  const record: LocalBookRecord = {
    id,
    userId: params.userId || 'local-student',
    title: (params.title || cleanBookTitleFromFilename(params.file.name)).trim(),
    fileName: params.file.name,
    fileSizeBytes: params.file.size,
    board: params.board,
    stateCode: toStateCode(params.stateName),
    classLevel: params.classLevel,
    subject: params.subject,
    medium: params.medium || 'English',
    chapterRange: params.chapterRange?.trim() || undefined,
    pageCount: initialPageCount,
    importedAt: new Date().toISOString(),
    lastOpenedPage: 1,
    bookmarks: [],
    sourcePortalId: params.sourcePortalId,
  };

  const blob = new Blob([await params.file.arrayBuffer()], { type: 'application/pdf' });
  const tx = db.transaction(['books_meta', 'books_blobs'], 'readwrite');
  await tx.objectStore('books_meta').put(record);
  await tx.objectStore('books_blobs').put({ id, blob });
  await tx.done;

  // Kick off full per-page text extraction asynchronously
  void indexBookTextInBackground(id, blob);

  return record;
}

export async function listLocalBooks(): Promise<LocalBookRecord[]> {
  try {
    const db = await getDb();
    const all = await db.getAll('books_meta');
    return all.sort(
      (a, b) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function getLocalBookBlob(bookId: string): Promise<Blob | null> {
  try {
    const db = await getDb();
    const entry = await db.get('books_blobs', bookId);
    return entry?.blob || null;
  } catch {
    return null;
  }
}

export async function getLocalBookPageText(
  bookId: string,
  pageNumber: number
): Promise<string | null> {
  try {
    const db = await getDb();
    const entry = await db.get('books_text', bookId);
    return entry?.pages?.[pageNumber] || null;
  } catch {
    return null;
  }
}

export async function getLocalBookAllText(
  bookId: string
): Promise<Record<number, string>> {
  try {
    const db = await getDb();
    const entry = await db.get('books_text', bookId);
    return entry?.pages || {};
  } catch {
    return {};
  }
}

export async function updateLocalBookMeta(
  bookId: string,
  updates: Partial<LocalBookRecord>
): Promise<LocalBookRecord | null> {
  try {
    const db = await getDb();
    const existing = await db.get('books_meta', bookId);
    if (!existing) return null;
    const next: LocalBookRecord = { ...existing, ...updates, id: bookId };
    await db.put('books_meta', next);
    return next;
  } catch {
    return null;
  }
}

export async function toggleBookBookmark(
  bookId: string,
  pageNumber: number
): Promise<number[]> {
  const db = await getDb();
  const existing = await db.get('books_meta', bookId);
  if (!existing) return [];
  const exists = existing.bookmarks.includes(pageNumber);
  const bookmarks = exists
    ? existing.bookmarks.filter((p) => p !== pageNumber)
    : [...existing.bookmarks, pageNumber].sort((a, b) => a - b);
  await db.put('books_meta', { ...existing, bookmarks });
  return bookmarks;
}

export async function deleteLocalBook(bookId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['books_meta', 'books_blobs', 'books_text'], 'readwrite');
  await tx.objectStore('books_meta').delete(bookId);
  await tx.objectStore('books_blobs').delete(bookId);
  await tx.objectStore('books_text').delete(bookId);
  await tx.done;
}

const SUBJECT_NORM_MAP: Record<string, string> = {
  maths: 'mathematics',
  math: 'mathematics',
  mathematics: 'mathematics',
  evs: 'environmental studies',
  'social studies': 'social science',
  'social science': 'social science',
  botany: 'biology',
  zoology: 'biology',
};

function normSubjectKey(s: string): string {
  const clean = (s || '').trim().toLowerCase();
  return SUBJECT_NORM_MAP[clean] || clean;
}

export async function findMatchingBooks(input: {
  subject: string;
  board?: EducationBoard;
  classLevel?: string;
}): Promise<LocalBookRecord[]> {
  const all = await listLocalBooks();
  const targetSubj = normSubjectKey(input.subject);

  const scored = all
    .filter((book) => {
      const bookSubj = normSubjectKey(book.subject);
      const subjMatches =
        bookSubj === targetSubj ||
        bookSubj.includes(targetSubj) ||
        targetSubj.includes(bookSubj) ||
        book.title.toLowerCase().includes(targetSubj);
      return subjMatches;
    })
    .map((book) => {
      let score = 0;
      if (normSubjectKey(book.subject) === targetSubj) score += 4;
      if (input.board && book.board === input.board) score += 2;
      if (input.classLevel && book.classLevel.toLowerCase() === input.classLevel.toLowerCase()) {
        score += 3;
      }
      return { book, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.book);
}

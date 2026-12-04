'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getSubjectsForClass, useStudyStore } from '@/store/useStudyStore';
import {
  cleanBookTitleFromFilename,
  deleteLocalBook,
  estimateBrowserStorage,
  importBookPdf,
  listLocalBooks,
  StorageEstimateInfo,
  updateLocalBookMeta,
  validatePdfMagicBytes,
} from '@/lib/db/bookStorage';
import { ALL_INDIAN_STATES_AND_UTS } from '@/config/indianEducationStructure';
import type { EducationBoard, LocalBookRecord } from '@/types/education';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  FileUp,
  HardDrive,
  Library,
  Loader2,
  Play,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { BookPdfViewer } from '@/components/live-class/BookPdfViewer';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BookLibraryClient: React.FC = () => {
  const router = useRouter();
  const {
    user,
    selectedState,
    boardCategory,
    classGrade,
    intermediateGroup,
    preferredLanguage,
    activeSubject,
    setActiveSubject,
  } = useStudyStore();

  const subjects = useMemo(
    () => getSubjectsForClass(classGrade, intermediateGroup),
    [classGrade, intermediateGroup]
  );

  const [books, setBooks] = useState<LocalBookRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');

  // Upload form state
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [bookTitle, setBookTitle] = useState<string>('');
  const [bookSubject, setBookSubject] = useState<string>(activeSubject || subjects[0] || 'Science');
  const [bookBoard, setBookBoard] = useState<EducationBoard>(
    (boardCategory as EducationBoard) || 'CBSE'
  );
  const [bookState, setBookState] = useState<string>(selectedState || 'Andhra Pradesh');
  const [bookMedium, setBookMedium] = useState<string>(preferredLanguage || 'English');
  const [chapterRange, setChapterRange] = useState<string>('');
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);

  // Preview / Re-tag state
  const [previewBook, setPreviewBook] = useState<LocalBookRecord | null>(null);
  const [retaggingBookId, setRetaggingBookId] = useState<string | null>(null);
  const [retagSubject, setRetagSubject] = useState<string>('');

  const refreshLibrary = useCallback(async () => {
    setLoading(true);
    const [list, est] = await Promise.all([listLocalBooks(), estimateBrowserStorage()]);
    setBooks(list);
    setStorageInfo(est);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  const handleCandidateFile = async (file: File | undefined | null) => {
    if (!file) return;
    setUploadError(null);
    setUploadSuccess(null);

    const check = await validatePdfMagicBytes(file);
    if (!check.valid) {
      setPendingFile(null);
      setUploadError(check.error || 'Invalid PDF file.');
      return;
    }

    const est = await estimateBrowserStorage(file.size);
    setStorageInfo(est);
    setPendingFile(file);
    setBookTitle(cleanBookTitleFromFilename(file.name));
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFile) return;

    setUploading(true);
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const saved = await importBookPdf({
        file: pendingFile,
        userId: user.id || 'local-student',
        title: bookTitle.trim() || cleanBookTitleFromFilename(pendingFile.name),
        board: bookBoard,
        stateName: bookState,
        classLevel: classGrade,
        subject: bookSubject,
        medium: bookMedium,
        chapterRange,
      });

      setUploadSuccess(`Saved "${saved.title}" offline (${saved.pageCount || 'indexing'} pages).`);
      setPendingFile(null);
      setBookTitle('');
      setChapterRange('');
      await refreshLibrary();
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to save PDF to IndexedDB.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (book: LocalBookRecord) => {
    await deleteLocalBook(book.id);
    if (previewBook?.id === book.id) {
      setPreviewBook(null);
    }
    await refreshLibrary();
  };

  const handleSaveRetag = async (bookId: string) => {
    if (!retagSubject) return;
    await updateLocalBookMeta(bookId, { subject: retagSubject });
    setRetaggingBookId(null);
    await refreshLibrary();
  };

  const handleOpenInLiveClass = (book: LocalBookRecord) => {
    setActiveSubject(book.subject);
    router.push(`/live-class/active?bookId=${encodeURIComponent(book.id)}&subject=${encodeURIComponent(book.subject)}`);
  };

  const totalStoredBytes = useMemo(
    () => books.reduce((sum, b) => sum + (b.fileSizeBytes || 0), 0),
    [books]
  );

  const uniqueSubjectsInLibrary = useMemo(
    () => Array.from(new Set([...subjects, ...books.map((b) => b.subject)])),
    [books, subjects]
  );

  const filteredBooks = useMemo(() => {
    if (subjectFilter === 'ALL') return books;
    return books.filter((b) => b.subject.toLowerCase() === subjectFilter.toLowerCase());
  }, [books, subjectFilter]);

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 p-4 sm:p-6 text-[#1E242B]">
      {/* Header */}
      <section className="rounded-2xl border-2 border-[#1E242B] bg-[#FFFFFF] p-5 sm:p-6 shadow-tactile">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-md bg-[#E8F0EC] px-2.5 py-1 text-xs font-bold text-[#2E6F5E]">
              <Library className="h-3.5 w-3.5" />
              <span>Private Offline Browser Storage (IndexedDB)</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1E242B]">
              My Books Library
            </h1>
            <p className="text-sm text-[#4A5562]">
              Official PDFs you downloaded and linked remain strictly in your private browser database for instant, zero-latency rendering inside Live Classes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/books/download"
              className="tactile-btn bg-[#C85A32] text-white px-4 py-2 text-xs gap-1.5"
            >
              <Download className="h-4 w-4" />
              <span>Download Official Books</span>
            </Link>
            <Link
              href="/live-class"
              className="tactile-btn bg-[#2E6F5E] text-white px-4 py-2 text-xs gap-1.5"
            >
              <Play className="h-4 w-4" />
              <span>Enter Live Class</span>
            </Link>
          </div>
        </div>

        {/* Storage Meter */}
        <div className="mt-4 pt-4 border-t border-[#D8D2C5] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-[#1E242B]">
            <HardDrive className="h-4 w-4 text-[#2E6F5E]" />
            <span>
              {books.length} PDF{books.length === 1 ? '' : 's'} Stored ({formatBytes(totalStoredBytes)})
            </span>
          </div>
          {storageInfo && storageInfo.quotaBytes > 0 && (
            <span className="text-[#4A5562]">
              Browser Storage Available: {formatBytes(storageInfo.availableBytes)}
            </span>
          )}
        </div>
        {storageInfo?.lowSpaceWarning && (
          <div className="mt-3 rounded-xl border border-amber-300 bg-[#FEF7EA] px-3 py-2 text-xs font-semibold text-[#1E242B]">
            {storageInfo.lowSpaceWarning}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Upload / Import Official PDF */}
        <section className="lg:col-span-4 rounded-2xl border-2 border-[#1E242B] bg-[#FFFFFF] p-4 sm:p-5 shadow-tactile space-y-4">
          <h2 className="text-sm font-extrabold text-[#1E242B] flex items-center gap-2">
            <FileUp className="h-4 w-4 text-[#C85A32]" />
            <span>Import Official PDF</span>
          </h2>

          <form onSubmit={(e) => void handleImport(e)} className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleCandidateFile(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                dragActive
                  ? 'border-[#2E6F5E] bg-[#E8F0EC]'
                  : 'border-[#D8D2C5] bg-[#FAF8F2]'
              }`}
            >
              <input
                id="library-pdf-input"
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => void handleCandidateFile(e.target.files?.[0])}
              />
              <label
                htmlFor="library-pdf-input"
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                <FileUp className="h-7 w-7 text-[#C85A32]" />
                <span className="text-xs font-bold text-[#1E242B]">
                  {pendingFile
                    ? `${pendingFile.name} (${formatBytes(pendingFile.size)})`
                    : 'Drag & drop .pdf or browse device'}
                </span>
                <span className="text-[11px] text-[#4A5562]">
                  Checks %PDF- signature • Up to 150 MB per book
                </span>
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#1E242B] mb-1">
                Book Title
              </label>
              <input
                type="text"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                placeholder="e.g. NCERT Class 10 Science"
                required={Boolean(pendingFile)}
                className="w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] px-3 py-2 text-xs text-[#1E242B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#1E242B] mb-1">
                  Subject
                </label>
                <select
                  value={bookSubject}
                  onChange={(e) => setBookSubject(e.target.value)}
                  className="w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] px-2.5 py-2 text-xs font-bold text-[#1E242B]"
                >
                  {uniqueSubjectsInLibrary.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#1E242B] mb-1">
                  Board
                </label>
                <select
                  value={bookBoard}
                  onChange={(e) => setBookBoard(e.target.value as EducationBoard)}
                  className="w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] px-2.5 py-2 text-xs font-bold text-[#1E242B]"
                >
                  <option value="CBSE">CBSE</option>
                  <option value="ICSE">ICSE</option>
                  <option value="STATE_BOARD">State Board</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#1E242B] mb-1">
                  State / UT
                </label>
                <select
                  value={bookState}
                  onChange={(e) => setBookState(e.target.value)}
                  className="w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] px-2.5 py-2 text-xs text-[#1E242B]"
                >
                  {ALL_INDIAN_STATES_AND_UTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#1E242B] mb-1">
                  Medium
                </label>
                <input
                  type="text"
                  value={bookMedium}
                  onChange={(e) => setBookMedium(e.target.value)}
                  className="w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] px-2.5 py-2 text-xs text-[#1E242B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#1E242B] mb-1">
                Chapter / Pages Note (Optional)
              </label>
              <input
                type="text"
                value={chapterRange}
                onChange={(e) => setChapterRange(e.target.value)}
                placeholder="e.g. Chapter 1–5 or Complete Textbook"
                className="w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] px-3 py-2 text-xs text-[#1E242B]"
              />
            </div>

            {uploadError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {uploadSuccess && (
              <div className="rounded-xl border border-[#2E6F5E]/40 bg-[#E8F0EC] p-3 text-xs font-bold text-[#2E6F5E] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{uploadSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!pendingFile || uploading}
              className="tactile-btn w-full bg-[#2E6F5E] text-white py-2.5 text-xs gap-1.5"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Storing &amp; Indexing PDF...</span>
                </>
              ) : (
                <>
                  <FileUp className="h-4 w-4" />
                  <span>Add Book to Offline Library</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* RIGHT: Stored Books Shelf */}
        <section className="lg:col-span-8 rounded-2xl border-2 border-[#1E242B] bg-[#FFFFFF] p-4 sm:p-5 shadow-tactile space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8D2C5] pb-3">
            <h2 className="text-sm font-extrabold text-[#1E242B]">
              Saved Books ({filteredBooks.length})
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSubjectFilter('ALL')}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold border ${
                  subjectFilter === 'ALL'
                    ? 'bg-[#1E242B] text-white border-[#1E242B]'
                    : 'bg-[#FAF8F2] text-[#1E242B] border-[#D8D2C5]'
                }`}
              >
                All Subjects
              </button>
              {uniqueSubjectsInLibrary.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSubjectFilter(sub)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold border ${
                    subjectFilter === sub
                      ? 'bg-[#C85A32] text-white border-[#1E242B]'
                      : 'bg-[#FAF8F2] text-[#1E242B] border-[#D8D2C5]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-14 text-xs font-bold text-[#4A5562] gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-[#C85A32]" />
              <span>Loading your IndexedDB library...</span>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] p-8 text-center space-y-3">
              <BookOpen className="h-8 w-8 text-[#C85A32] mx-auto" />
              <h3 className="text-sm font-extrabold text-[#1E242B]">
                No Downloaded Books Linked Yet
              </h3>
              <p className="text-xs text-[#4A5562] max-w-md mx-auto">
                Visit the Official Govt Portal Gateway to download textbooks for {boardCategory} ({classGrade}), then drop the PDF on the left. Live Classes still provide streaming AI Notes automatically even without a PDF!
              </p>
              <Link
                href="/books/download"
                className="tactile-btn inline-flex bg-[#C85A32] text-white px-4 py-2 text-xs gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Open Official Download Gateway</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBooks.map((book) => (
                <article
                  key={book.id}
                  className="rounded-xl border-2 border-[#D8D2C5] bg-[#FAF8F2] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-[#E8F0EC] border border-[#2E6F5E]/30 px-2 py-0.5 text-[10.5px] font-extrabold text-[#2E6F5E]">
                        {book.subject}
                      </span>
                      <span className="text-[11px] font-semibold text-[#4A5562]">
                        {formatBytes(book.fileSizeBytes)} • {book.pageCount > 0 ? `${book.pageCount} pages` : 'PDF Ready'}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-[#1E242B] leading-snug">
                      {book.title}
                    </h3>
                    <p className="text-[11px] text-[#4A5562]">
                      {book.board} • {book.classLevel} • {book.medium}
                      {book.chapterRange ? ` • ${book.chapterRange}` : ''}
                    </p>
                  </div>

                  {retaggingBookId === book.id ? (
                    <div className="flex items-center gap-1.5 pt-2 border-t border-[#D8D2C5]">
                      <select
                        value={retagSubject}
                        onChange={(e) => setRetagSubject(e.target.value)}
                        className="flex-1 rounded-lg border border-[#1E242B] bg-white px-2 py-1 text-xs font-bold"
                      >
                        {uniqueSubjectsInLibrary.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleSaveRetag(book.id)}
                        className="rounded-lg bg-[#2E6F5E] text-white px-2.5 py-1 text-xs font-bold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setRetaggingBookId(null)}
                        className="rounded-lg border border-[#D8D2C5] bg-white px-2 py-1 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D8D2C5]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewBook(book)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1E242B] hover:border-[#1E242B]"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRetaggingBookId(book.id);
                            setRetagSubject(book.subject);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#4A5562] hover:border-[#1E242B]"
                        >
                          <Tag className="h-3 w-3" />
                          <span>Re-tag</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(book)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                          title="Remove from browser IndexedDB"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenInLiveClass(book)}
                        className="tactile-btn bg-[#C85A32] text-white px-3 py-1.5 text-[11px] gap-1"
                      >
                        <Play className="h-3 w-3" />
                        <span>Open in Live Class</span>
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Inline Offline Book Preview Modal */}
      {previewBook && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-5xl rounded-2xl border-2 border-[#1E242B] bg-[#F7F4EB] p-4 shadow-2xl space-y-3 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 border-b border-[#D8D2C5] pb-2">
              <div className="text-sm font-extrabold text-[#1E242B]">
                Preview: {previewBook.title}
              </div>
              <button
                type="button"
                onClick={() => setPreviewBook(null)}
                className="rounded-lg border border-[#1E242B] bg-white p-1.5 text-[#1E242B]"
                aria-label="Close Preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <BookPdfViewer
              book={previewBook}
              allSubjectBooks={[previewBook]}
              onSelectBook={() => {}}
              onBookmarksChanged={() => void refreshLibrary()}
            />
          </div>
        </div>
      )}
    </div>
  );
};

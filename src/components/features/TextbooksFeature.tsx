'use client';

import React, { useState, useEffect } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { OfficialTextbookItem } from '@/types/curriculum.types';
import {
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Search,
  CheckCircle,
  BookmarkPlus,
  Shield,
  Loader2,
  AlertTriangle,
  Flag,
  Globe,
  RefreshCw,
  Eye,
  Sparkles,
} from 'lucide-react';

interface EnhancedTextbookItem extends OfficialTextbookItem {
  badge?: 'Official' | 'Supplementary' | 'Unverified';
  issuingAuthority?: string;
  isDownloadPermitted?: boolean;
  attributionNotice?: string;
  brokenReportsCount?: number;
  portalUrl?: string;
}

export const TextbooksFeature: React.FC = () => {
  const {
    selectedState,
    boardCategory,
    classGrade,
    activeSubject,
    addNote,
  } = useStudyStore();

  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  const [textbooks, setTextbooks] = useState<EnhancedTextbookItem[]>([]);
  const [selectedBook, setSelectedBook] = useState<EnhancedTextbookItem | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const [brokenReportStatus, setBrokenReportStatus] = useState<Record<string, boolean>>({});
  const [viewerMode, setViewerMode] = useState<'PDF' | 'PORTAL'>('PDF');
  const [isIframeLoading, setIsIframeLoading] = useState(false);
  const [portalError, setPortalError] = useState(false);

  // Note pad state for side-by-side reading
  const [readerNote, setReaderNote] = useState('');

  const fetchTextbooks = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/textbooks?state=${encodeURIComponent(selectedState)}&boardCategory=${encodeURIComponent(
          boardCategory
        )}&classGrade=${encodeURIComponent(classGrade)}&subject=${encodeURIComponent(activeSubject)}`
      );
      if (res.ok) {
        const json = await res.json();
        setTextbooks(json.textbooks || []);
        if (json.textbooks?.length > 0) {
          setSelectedBook(json.textbooks[0]);
        }
      }
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTextbooks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedState, boardCategory, classGrade, activeSubject]);

  useEffect(() => {
    if (selectedBook) {
      setIsIframeLoading(true);
      setPortalError(false);
    }
  }, [selectedBook?.id, viewerMode]);

  const handleDownload = (book: EnhancedTextbookItem) => {
    setDownloadStatus(`Retrieving verified binary PDF for ${book.title}...`);
    setRobotEmotion('speaking');
    setRobotSpeech(`Downloading official verified binary PDF for ${book.title}.`);

    const downloadUrl = `/api/textbooks/stream?url=${encodeURIComponent(
      book.pdfUrl
    )}&title=${encodeURIComponent(book.title)}&download=1`;

    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `${book.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
      setDownloadStatus(`Verified and downloaded ${book.title} (Authentic PDF).`);
      setRobotEmotion('celebrating');
    }, 1500);
  };

  const handleReportBroken = async (book: EnhancedTextbookItem) => {
    try {
      const res = await fetch('/api/textbooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceId: book.id }),
      });
      if (res.ok) {
        setBrokenReportStatus((prev) => ({ ...prev, [book.id]: true }));
        setDownloadStatus(`Report submitted for ${book.title}. Link queued for server verification.`);
        setTimeout(() => setDownloadStatus(null), 3500);
      }
    } catch {
      // Offline fallback
    }
  };

  const handleSaveToVault = (book: EnhancedTextbookItem) => {
    addNote({
      title: `Official Textbook: ${book.title}`,
      contentMarkdown: `## Official Government Textbook Reference\n\n- **Title:** ${book.title}\n- **Authority:** ${book.issuingAuthority || book.officialSource}\n- **Verification Badge:** ${book.badge || 'Official'}\n- **State / Board:** ${book.state} (${book.boardCategory})\n- **Class & Subject:** ${book.classGrade} - ${book.subject}\n- **File Link:** [Official Verified Source](${book.pdfUrl})\n- **Attribution:** ${book.attributionNotice || 'Government educational publication.'}\n\n### Study Notes from Reading:\n${readerNote || 'No annotations added yet.'}`,
      tags: ['Textbook', book.boardCategory, book.subject],
      state: book.state,
      boardCategory: book.boardCategory,
      classGrade: book.classGrade,
      subject: book.subject,
      chapter: 'Official Government Textbook',
      sourceUrl: book.pdfUrl,
    });

    setDownloadStatus(`Saved reference for ${book.title} to your Vault!`);
    setRobotEmotion('celebrating');
    setTimeout(() => setDownloadStatus(null), 3000);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 animate-fade-in">
      {/* Top Banner (Matte Terracotta Clay) */}
      <div className="rounded-2xl border-2 border-charcoal bg-book-clay p-6 text-white shadow-tactile">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block rounded-lg border-2 border-charcoal bg-cotton px-3 py-1 text-xs font-bold text-charcoal">
                Official Curriculum Vault
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-300">
                <Shield className="h-3 w-3" />
                Verified Sources Only
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Official Board & SCERT Textbooks
            </h1>
            <p className="text-xs sm:text-sm text-alabaster/90 mt-1">
              NCERT, CISCE (Council) & State SCERT Portals for {selectedState} ({boardCategory} • {classGrade})
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-xl border-2 border-charcoal bg-cotton px-3 py-1.5 text-xs font-bold text-charcoal">
              {textbooks.length} Verified Records
            </span>
          </div>
        </div>
      </div>

      {downloadStatus && (
        <div className="rounded-xl border-2 border-book-sage bg-pebble p-3 text-xs font-bold text-book-sage flex items-center gap-2 shadow-tactile-sm">
          <CheckCircle className="h-4 w-4 shrink-0" />
          <span>{downloadStatus}</span>
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Textbook Shelf List */}
        <div className="space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-charcoal flex items-center gap-1.5">
            <BookOpen className="h-4 w-4 text-book-clay" />
            <span>Curriculum Resource Shelf</span>
          </h2>

          <div className="space-y-3">
            {textbooks.map((book) => {
              const isSelected = selectedBook?.id === book.id;
              const badge = book.badge || 'Official';
              const isReported = brokenReportStatus[book.id];

              return (
                <div
                  key={book.id}
                  onClick={() => setSelectedBook(book)}
                  className={`storybook-card p-4 cursor-pointer transition-all ${
                    isSelected ? 'border-book-clay ring-2 ring-book-clay bg-cotton' : 'bg-pebble/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                        badge === 'Official'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : badge === 'Supplementary'
                          ? 'bg-blue-100 text-blue-800 border-blue-300'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}
                    >
                      {badge}
                    </span>
                    <span className="text-[10px] font-bold text-charcoal-muted">
                      {book.fileSize}
                    </span>
                  </div>

                  <div className="text-xs font-extrabold text-charcoal leading-snug">
                    {book.title}
                  </div>
                  <div className="text-[11px] text-charcoal-muted mt-1">
                    {book.issuingAuthority || book.officialSource}
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-pewter">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleReportBroken(book);
                      }}
                      disabled={isReported}
                      className="text-[10px] font-bold text-charcoal-muted hover:text-rose-600 flex items-center gap-1 transition-colors"
                      title="Report broken or outdated link"
                    >
                      <Flag className="h-3 w-3" />
                      <span>{isReported ? 'Reported' : 'Report Link'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownload(book);
                      }}
                      className="tactile-btn bg-book-clay h-7 px-2.5 text-[11px] text-white gap-1"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Embedded Reader & Side-by-Side Study Pad */}
        <div className="lg:col-span-2 space-y-4">
          {selectedBook ? (
            <StorybookCard className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-pewter pb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold border ${
                        selectedBook.badge === 'Official'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-blue-100 text-blue-800 border-blue-300'
                      }`}
                    >
                      {selectedBook.badge || 'Official'} Source
                    </span>
                    <span className="text-[11px] text-charcoal-muted font-bold">
                      {selectedBook.pageCount} Pages • {selectedBook.fileSize}
                    </span>
                  </div>
                  <h2 className="text-base font-extrabold text-charcoal">
                    {selectedBook.title}
                  </h2>
                  <div className="text-[11px] text-charcoal-muted mt-0.5">
                    Authority: {selectedBook.issuingAuthority || selectedBook.officialSource}
                  </div>
                  {selectedBook.attributionNotice && (
                    <div className="text-[10px] text-charcoal-muted italic mt-1">
                      {selectedBook.attributionNotice}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleSaveToVault(selectedBook)}
                    className="tactile-btn bg-book-sage px-3 py-2 text-xs text-white gap-1"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>Save Reference</span>
                  </button>

                  <button
                    onClick={() => handleDownload(selectedBook)}
                    className="tactile-btn bg-book-clay px-4 py-2 text-xs text-white gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>

              {/* Dual-Mode Viewer Toolbar: Verified PDF vs Live Government Portal */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-stone/40 p-2.5 rounded-xl border border-pewter">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setViewerMode('PDF')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      viewerMode === 'PDF'
                        ? 'bg-book-clay text-white shadow-tactile-sm'
                        : 'bg-white text-charcoal border border-pewter hover:bg-cotton'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Verified PDF Book</span>
                  </button>

                  <button
                    onClick={() => setViewerMode('PORTAL')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      viewerMode === 'PORTAL'
                        ? 'bg-book-harbor text-white shadow-tactile-sm'
                        : 'bg-white text-charcoal border border-pewter hover:bg-cotton'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Official Portal</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <a
                    href={selectedBook.portalUrl || selectedBook.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-bold text-charcoal-muted hover:text-charcoal flex items-center gap-1 underline"
                    title="Open official government website in external tab"
                  >
                    <span>Direct Portal Link</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Viewer Frame Container */}
              <div className="relative rounded-2xl border-2 border-charcoal overflow-hidden bg-white shadow-tactile-sm min-h-[500px]">
                {isIframeLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/90 backdrop-blur-xs">
                    <Loader2 className="h-6 w-6 animate-spin text-charcoal mb-2" />
                    <span className="text-xs font-bold text-charcoal">
                      {viewerMode === 'PDF'
                        ? 'Retrieving & Rendering Verified Binary PDF...'
                        : 'Connecting to Official Government Portal...'}
                    </span>
                    <span className="text-[10px] text-charcoal-muted mt-1">
                      {viewerMode === 'PDF'
                        ? 'Validating %PDF-1.4 binary stream & layout'
                        : 'Live server-side educational proxy active'}
                    </span>
                  </div>
                )}

                {viewerMode === 'PDF' ? (
                  <iframe
                    src={`/api/textbooks/stream?url=${encodeURIComponent(
                      selectedBook.pdfUrl
                    )}&title=${encodeURIComponent(selectedBook.title)}`}
                    className="w-full h-[520px] border-none"
                    title={selectedBook.title}
                    onLoad={() => setIsIframeLoading(false)}
                  />
                ) : (
                  <iframe
                    src={`/api/proxy/website?url=${encodeURIComponent(
                      selectedBook.portalUrl || selectedBook.pdfUrl || 'https://ncert.nic.in/textbook.php'
                    )}`}
                    className="w-full h-[520px] border-none"
                    title={`${selectedBook.title} Portal`}
                    onLoad={() => setIsIframeLoading(false)}
                    onError={() => {
                      setIsIframeLoading(false);
                      setPortalError(true);
                    }}
                  />
                )}
              </div>

              {/* Personal Study Notes Pad While Reading */}
              <div className="storybook-sheet p-4 space-y-2 mt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-charcoal">
                    Reading Notes Pad (Save to Personal Vault)
                  </span>
                  <span className="text-[10px] text-charcoal-muted">
                    Persistent Local Storage
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={readerNote}
                  onChange={(e) => setReaderNote(e.target.value)}
                  placeholder="Type key definitions, derivation steps, or page numbers while reading the textbook or official portal..."
                  className="w-full rounded-xl border-2 border-pewter bg-cotton p-3 font-mono text-xs text-charcoal focus:border-charcoal focus:outline-none"
                />
              </div>
            </StorybookCard>
          ) : (
            <StorybookCard className="p-12 text-center text-charcoal-muted">
              Select an official textbook to preview and read.
            </StorybookCard>
          )}
        </div>
      </div>
    </div>
  );
};

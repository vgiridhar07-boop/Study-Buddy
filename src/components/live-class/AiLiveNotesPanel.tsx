'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LessonMarkdownBody } from '@/components/live-class/LessonTextView';
import { normalizeMarkdownText } from '@/lib/live-class/lessonLoader';
import { useStudyStore } from '@/store/useStudyStore';
import type { AiNotesDepth, EducationBoard } from '@/types/education';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FileUp,
  Globe,
  Loader2,
  RefreshCw,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';

interface AiLiveNotesPanelProps {
  sessionId: string;
  board: EducationBoard;
  stateName: string;
  classLevel: string;
  stream?: string;
  medium: string;
  subject: string;
  chapter: string;
  topic: string;
  hasLinkedBook: boolean;
  groundedPage?: { pageNumber: number; pageText: string } | null;
  onClearGroundedPage?: () => void;
  onOpenPortalRedirect: () => void;
  onAttachLocalPdf: () => void;
}

const LIVE_NOTES_CACHE_PREFIX = 'smartedu_ai_live_notes_v1_';

export const AiLiveNotesPanel: React.FC<AiLiveNotesPanelProps> = ({
  sessionId,
  board,
  stateName,
  classLevel,
  stream,
  medium,
  subject,
  chapter,
  topic,
  hasLinkedBook,
  groundedPage,
  onClearGroundedPage,
  onOpenPortalRedirect,
  onAttachLocalPdf,
}) => {
  const { addNote } = useStudyStore();

  const [depth, setDepth] = useState<AiNotesDepth>('STANDARD');
  const [markdown, setMarkdown] = useState<string>('');
  const [streaming, setStreaming] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(false);
  const [savedToVault, setSavedToVault] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [syncTick, setSyncTick] = useState<number>(0);

  const abortRef = useRef<AbortController | null>(null);

  const cacheKey = useMemo(() => {
    const pageSuffix = groundedPage ? `_p${groundedPage.pageNumber}` : '';
    return `${LIVE_NOTES_CACHE_PREFIX}${sessionId}_${board}_${classLevel}_${subject}_${topic}_${depth}${pageSuffix}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');
  }, [board, classLevel, depth, groundedPage, sessionId, subject, topic]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const streamNotes = useCallback(
    async (forceNetwork = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setErrorMsg(null);
      setSavedToVault(false);

      // Load cached session notes if available offline or unless regenerating
      if (!forceNetwork && typeof window !== 'undefined') {
        try {
          const cached = window.localStorage.getItem(cacheKey);
          if (cached && cached.trim().length > 80) {
            setMarkdown(cached);
            setStreaming(false);
            return;
          }
        } catch {
          // Ignore storage error
        }
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOffline(true);
        setErrorMsg('You are offline. Reconnect and click "Retry when online" to stream fresh AI notes.');
        return;
      }

      setStreaming(true);
      setMarkdown('');

      try {
        const res = await fetch('/api/ai/live-notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            board,
            state: stateName,
            classLevel,
            stream,
            medium,
            subject,
            chapter,
            topic,
            depth,
            pdfPageNumber: groundedPage?.pageNumber,
            pdfPageText: groundedPage?.pageText,
          }),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || `Live notes stream failed (HTTP ${res.status})`);
        }

        if (!res.body) {
          throw new Error('Readable stream unavailable from AI Live Notes endpoint.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const evtStr of events) {
            const line = evtStr
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (!line) continue;

            const payload = JSON.parse(line.slice(6));
            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.token) {
              accumulated += payload.token;
              setMarkdown(normalizeMarkdownText(accumulated));
            }
            if (payload.done && payload.fullText) {
              accumulated = payload.fullText;
              setMarkdown(payload.fullText);
            }
          }
        }

        if (accumulated.trim().length > 40 && typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(cacheKey, normalizeMarkdownText(accumulated));
          } catch {
            // Ignore storage quota warning
          }
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        setErrorMsg(err?.message || 'Unable to generate AI Live Notes.');
      } finally {
        if (!controller.signal.aborted) {
          setStreaming(false);
        }
      }
    },
    [
      board,
      cacheKey,
      chapter,
      classLevel,
      depth,
      groundedPage,
      medium,
      stateName,
      stream,
      subject,
      topic,
    ]
  );

  useEffect(() => {
    void streamNotes(syncTick > 0);
    return () => {
      abortRef.current?.abort();
    };
  }, [cacheKey, streamNotes, syncTick]);

  const handleSaveNotes = () => {
    if (!markdown.trim()) return;
    addNote({
      title: `Live Notes: ${subject} — ${topic}`,
      contentMarkdown: markdown,
      tags: ['Live Class Notes', board, subject, depth],
      state: stateName,
      boardCategory: board,
      classGrade: classLevel,
      subject,
      chapter,
    });
    setSavedToVault(true);
    setTimeout(() => setSavedToVault(false), 3000);
  };

  const handleCopyMarkdown = async () => {
    if (!markdown.trim() || typeof navigator === 'undefined') return;
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportMarkdown = () => {
    if (!markdown.trim()) return;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${subject}_${topic}`.replace(/[^a-zA-Z0-9_-]/g, '_') + '.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border-2 border-[#1E242B] bg-[#FFFFFF] p-4 shadow-tactile flex flex-col space-y-3">
      {/* Automatic Fallback Notice when No Book is Linked */}
      {!hasLinkedBook && !bannerDismissed && (
        <div className="rounded-xl border border-[#D99B26]/60 bg-[#FEF7EA] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="space-y-0.5 text-[#1E242B]">
            <div className="font-extrabold">
              No {subject} PDF attached yet — showing real-time AI Live Notes automatically
            </div>
            <p className="text-[11px] text-[#4A5562]">
              You can download the official book anytime and attach it without interrupting your class.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenPortalRedirect}
              className="rounded-lg border border-[#1E242B] bg-white px-2.5 py-1 text-[11px] font-bold text-[#1E242B] inline-flex items-center gap-1"
            >
              <Globe className="h-3 w-3 text-[#C85A32]" />
              <span>Govt Portal</span>
            </button>
            <button
              type="button"
              onClick={onAttachLocalPdf}
              className="rounded-lg border border-[#1E242B] bg-[#2E6F5E] px-2.5 py-1 text-[11px] font-bold text-white inline-flex items-center gap-1"
            >
              <FileUp className="h-3 w-3" />
              <span>Attach PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss banner"
              className="p-1 text-[#4A5562] hover:text-[#1E242B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Grounded PDF Page Pill */}
      {groundedPage && (
        <div className="rounded-xl border border-[#2E6F5E]/40 bg-[#E8F0EC] px-3 py-2 flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#2E6F5E]">
            Grounded on Textbook Page {groundedPage.pageNumber}
          </span>
          {onClearGroundedPage && (
            <button
              type="button"
              onClick={onClearGroundedPage}
              className="text-[11px] font-bold underline text-[#1E242B]"
            >
              Return to Topic Overview
            </button>
          )}
        </div>
      )}

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8D2C5] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'STANDARD', label: 'Standard' },
              { id: 'SIMPLIFIED', label: 'Explain Simply' },
              { id: 'EXAM_PREP', label: 'Exam Revision' },
            ] as const
          ).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDepth(d.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition-colors ${
                depth === d.id
                  ? 'border-[#1E242B] bg-[#2E6F5E] text-white'
                  : 'border-[#D8D2C5] bg-[#FAF8F2] text-[#1E242B] hover:border-[#1E242B]'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSyncTick((t) => t + 1)}
            disabled={streaming}
            className="rounded-lg border border-[#D8D2C5] bg-[#FAF8F2] px-2.5 py-1 text-[11px] font-bold text-[#1E242B] inline-flex items-center gap-1 hover:border-[#1E242B]"
            title="Regenerate or sync with current topic"
          >
            <RefreshCw className={`h-3 w-3 ${streaming ? 'animate-spin' : ''}`} />
            <span>{streaming ? 'Streaming...' : 'Sync Topic'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveNotes}
            disabled={!markdown.trim()}
            className="rounded-lg border border-[#D8D2C5] bg-[#FAF8F2] px-2.5 py-1 text-[11px] font-bold text-[#1E242B] inline-flex items-center gap-1 hover:border-[#1E242B] disabled:opacity-40"
          >
            {savedToVault ? <Check className="h-3 w-3 text-[#2E6F5E]" /> : <BookmarkPlus className="h-3 w-3" />}
            <span>{savedToVault ? 'Saved' : 'Save Notes'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            disabled={!markdown.trim()}
            className="rounded-lg border border-[#D8D2C5] bg-[#FAF8F2] px-2 py-1 text-[11px] font-bold text-[#1E242B] inline-flex items-center gap-1 disabled:opacity-40"
            title="Copy Markdown"
          >
            {copied ? <Check className="h-3 w-3 text-[#2E6F5E]" /> : <Copy className="h-3 w-3" />}
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={!markdown.trim()}
            className="rounded-lg border border-[#D8D2C5] bg-[#FAF8F2] px-2 py-1 text-[11px] font-bold text-[#1E242B] inline-flex items-center gap-1 disabled:opacity-40"
            title="Export .md"
          >
            <Download className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Offline / Error Banner */}
      {(isOffline || errorMsg) && (
        <div className="rounded-xl border border-amber-300 bg-[#FEF7EA] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#1E242B]">
            {isOffline ? (
              <WifiOff className="h-4 w-4 text-[#C85A32]" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-[#C85A32]" />
            )}
            <span>{errorMsg || 'Offline — showing cached live class notes if stored.'}</span>
          </div>
          <button
            type="button"
            onClick={() => void streamNotes(true)}
            className="tactile-btn bg-[#C85A32] text-white px-3 py-1 text-[11px]"
          >
            Retry when online
          </button>
        </div>
      )}

      {/* Streaming Notes Viewport */}
      <div className="max-h-[640px] overflow-y-auto rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] p-4 sm:p-5">
        {streaming && !markdown ? (
          <div className="space-y-3 py-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#2E6F5E]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Streaming {board} {classLevel} live notes for {topic}...</span>
            </div>
            <div className="h-4 w-3/4 rounded bg-[#EFECE2] animate-pulse" />
            <div className="h-4 w-full rounded bg-[#EFECE2] animate-pulse" />
            <div className="h-20 w-full rounded-xl bg-[#EFECE2]/70 animate-pulse" />
          </div>
        ) : markdown ? (
          <>
            {streaming && (
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-md bg-[#E8F0EC] px-2 py-0.5 text-[10.5px] font-bold text-[#2E6F5E]">
                <Sparkles className="h-3 w-3 animate-pulse" />
                <span>Live streaming from Gemini Flash...</span>
              </div>
            )}
            <LessonMarkdownBody content={markdown} />
          </>
        ) : (
          <div className="text-xs text-[#4A5562] py-8 text-center">
            Click <strong>Sync Topic</strong> to generate live class study notes.
          </div>
        )}
      </div>
    </div>
  );
};

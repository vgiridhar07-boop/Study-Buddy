'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { useVoiceAgentContext } from '@/contexts/VoiceAgentContext';
import { useVoiceAgent } from '@/hooks/useVoiceAgent';
import type { ResolvedTextbookResult } from '@/lib/textbooks/resolver';
import type { VerifiedLessonVideo } from '@/lib/youtube/finder';
import {
  normalizeStudentAcademicProfile,
  resolveTodayScheduledLessons,
  TodayLessonItem,
} from '@/lib/live-class/lessonLoader';
import {
  cleanBookTitleFromFilename,
  findMatchingBooks,
  importBookPdf,
  validatePdfMagicBytes,
} from '@/lib/db/bookStorage';
import type { EducationBoard, LiveClassStudyMode, LocalBookRecord } from '@/types/education';
import { LessonMarkdownBody } from '@/components/live-class/LessonTextView';
import { BookPdfViewer } from '@/components/live-class/BookPdfViewer';
import { AiLiveNotesPanel } from '@/components/live-class/AiLiveNotesPanel';
import { OfficialPortalGateway } from '@/components/books/OfficialPortalGateway';
import { PdfViewer } from '@/components/live-class/PdfViewer';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Columns2,
  ExternalLink,
  FileUp,
  Globe,
  Loader2,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Volume2,
  X,
  Youtube,
  MessageSquare,
} from 'lucide-react';

interface TutorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export interface LiveClassWorkspaceProps {
  sessionId?: string;
  initialBookId?: string;
  initialSubject?: string;
}

export const LiveClassWorkspace: React.FC<LiveClassWorkspaceProps> = ({
  sessionId = 'today-live',
  initialBookId,
  initialSubject,
}) => {
  const {
    user,
    selectedState,
    boardCategory,
    classGrade,
    intermediateGroup,
    activeSubject,
    preferredLanguage,
    liveClassPreferredMode,
    setLiveClassPreferredMode,
    setActiveSubject,
  } = useStudyStore();
  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  useEffect(() => {
    if (initialSubject && initialSubject !== activeSubject) {
      setActiveSubject(initialSubject);
    }
  }, [initialSubject, activeSubject, setActiveSubject]);

  const normalizedProfile = useMemo(
    () =>
      normalizeStudentAcademicProfile({
        state: selectedState,
        board: boardCategory,
        classLevel: classGrade,
        stream: intermediateGroup,
        subject: activeSubject,
      }),
    [activeSubject, boardCategory, classGrade, intermediateGroup, selectedState]
  );

  // 1. Resolve today's scheduled lessons deterministically using normalized state/board/class/subject
  const todayLessons = useMemo<TodayLessonItem[]>(
    () =>
      resolveTodayScheduledLessons({
        selectedState,
        boardCategory,
        classGrade,
        intermediateGroup,
        activeSubject,
      }),
    [activeSubject, boardCategory, classGrade, intermediateGroup, selectedState]
  );

  const [selectedLessonIndex, setSelectedLessonIndex] = useState<number>(0);
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const activeLesson = todayLessons[selectedLessonIndex] || todayLessons[0];

  // 2A. Dual-Mode Book View vs AI Live Notes (IndexedDB local library + streaming Gemini fallback)
  const [studyMode, setStudyMode] = useState<LiveClassStudyMode>('AI_NOTES');
  const [linkedBooks, setLinkedBooks] = useState<LocalBookRecord[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string>('');
  const [booksChecked, setBooksChecked] = useState<boolean>(false);
  const [groundedPage, setGroundedPage] = useState<{ pageNumber: number; pageText: string } | null>(
    null
  );
  const [portalModalOpen, setPortalModalOpen] = useState<boolean>(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [attachingPdf, setAttachingPdf] = useState<boolean>(false);
  const inlineFileInputRef = useRef<HTMLInputElement>(null);

  // 2B. Optional Government Textbook reference modal fallback
  const [pdfData, setPdfData] = useState<ResolvedTextbookResult | null>(null);
  const [pdfLoading, setPdfLoading] = useState<boolean>(true);
  const [isFullscreenPdf, setIsFullscreenPdf] = useState<boolean>(false);
  const [showGovtRefStream, setShowGovtRefStream] = useState<boolean>(false);

  // 3. Verified YouTube Videos state
  const [videos, setVideos] = useState<VerifiedLessonVideo[]>([]);
  const [videosLoading, setVideosLoading] = useState<boolean>(true);
  const [verificationMethod, setVerificationMethod] = useState<string>('');
  const [activeVideo, setActiveVideo] = useState<VerifiedLessonVideo | null>(null);
  const [hiddenVideoIds, setHiddenVideoIds] = useState<Record<string, boolean>>({});

  // 4. AI Tutor & Voice Panel state
  const [isTutorOpen, setIsTutorOpen] = useState<boolean>(true);
  const [chatInput, setChatInput] = useState<string>('');
  const [isChatSending, setIsChatSending] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<TutorChatMessage[]>([]);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const liveVoice = useVoiceAgentContext();

  const lessonExcerpt = useMemo(() => {
    if (!activeLesson) return '';
    return [
      `Chapter: ${activeLesson.chapterTitle}`,
      `Unit: ${activeLesson.unitTitle}`,
      `Topics: ${activeLesson.microTopics.join(', ')}`,
      activeLesson.keyFormulas.length > 0
        ? `Key Formulas: ${activeLesson.keyFormulas.join(' | ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }, [activeLesson]);

  const voiceAgent = useVoiceAgent({
    studentContext: {
      state: selectedState,
      board: boardCategory,
      classLevel: classGrade,
      stream: intermediateGroup,
      subject: activeLesson?.subject || activeSubject,
      chapterTitle: activeLesson?.chapterTitle,
      pdfExcerpt: lessonExcerpt,
    },
    language: preferredLanguage || 'English',
    onReply: ({ userText, reply }) => {
      setChatMessages((prev) => [
        ...prev,
        { id: `u_${Date.now()}`, role: 'user', content: userText },
        { id: `a_${Date.now()}`, role: 'assistant', content: reply },
      ]);
    },
  });

  // Auto-scroll chat feed
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const refreshMatchingBooks = useCallback(async () => {
    if (!activeLesson) return;
    const matches = await findMatchingBooks({
      subject: activeLesson.normalizedSubject,
      board: (boardCategory as EducationBoard) || 'CBSE',
      classLevel: classGrade,
    });
    setLinkedBooks(matches);
    setBooksChecked(true);

    if (matches.length > 0) {
      const targetId =
        initialBookId && matches.some((m) => m.id === initialBookId)
          ? initialBookId
          : matches[0].id;
      setSelectedBookId((prev) =>
        prev && matches.some((m) => m.id === prev) ? prev : targetId
      );
      setStudyMode(liveClassPreferredMode || 'BOOK_VIEW');
    } else {
      setSelectedBookId('');
      // CRITICAL: Automatically fall back to streaming AI Live Notes when no PDF is linked
      setStudyMode('AI_NOTES');
    }
  }, [activeLesson, boardCategory, classGrade, initialBookId, liveClassPreferredMode]);

  useEffect(() => {
    setGroundedPage(null);
    void refreshMatchingBooks();
  }, [refreshMatchingBooks]);

  const activeLinkedBook = useMemo(
    () => linkedBooks.find((b) => b.id === selectedBookId) || linkedBooks[0] || null,
    [linkedBooks, selectedBookId]
  );

  const handleModeChange = (nextMode: LiveClassStudyMode) => {
    setStudyMode(nextMode);
    if (activeLinkedBook) {
      setLiveClassPreferredMode(nextMode);
    }
  };

  const handleInlineAttachPdfFile = async (file: File | undefined | null) => {
    if (!file || !activeLesson) return;
    setAttachError(null);
    setAttachingPdf(true);
    try {
      const check = await validatePdfMagicBytes(file);
      if (!check.valid) {
        throw new Error(check.error || 'Invalid PDF file.');
      }

      const saved = await importBookPdf({
        file,
        userId: user.id || 'local-student',
        title: cleanBookTitleFromFilename(file.name),
        board: (boardCategory as EducationBoard) || 'CBSE',
        stateName: selectedState,
        classLevel: classGrade,
        subject: activeLesson.normalizedSubject,
        medium: preferredLanguage || 'English',
      });

      const matches = await findMatchingBooks({
        subject: activeLesson.normalizedSubject,
        board: (boardCategory as EducationBoard) || 'CBSE',
        classLevel: classGrade,
      });
      setLinkedBooks(matches.length > 0 ? matches : [saved]);
      setSelectedBookId(saved.id);
      setStudyMode('BOOK_VIEW');
      setLiveClassPreferredMode('BOOK_VIEW');
    } catch (err: any) {
      setAttachError(err?.message || 'Unable to attach PDF.');
    } finally {
      setAttachingPdf(false);
    }
  };

  // Fetch Official Govt Reference metadata + Verified YouTube Videos without interrupting live UI
  const loadLessonResources = useCallback(
    async (lesson: TodayLessonItem, skipVideoCache = false) => {
      const controller = new AbortController();

      setPdfLoading(true);
      setVideosLoading(true);
      setHiddenVideoIds({});

      const pdfParams = new URLSearchParams({
        state: selectedState,
        board: boardCategory,
        classLevel: classGrade,
        stream: intermediateGroup,
        subject: lesson.normalizedSubject,
        chapterNumber: String(lesson.chapterNumber),
        chapterTitle: lesson.chapterTitle,
        medium: preferredLanguage || 'English',
      });

      const ytParams = new URLSearchParams({
        state: selectedState,
        board: boardCategory,
        classLevel: classGrade,
        stream: intermediateGroup,
        subject: lesson.subject,
        chapterTitle: lesson.chapterTitle,
        topic: lesson.microTopics[0] || lesson.chapterTitle,
        language: preferredLanguage || 'English',
      });
      if (skipVideoCache) ytParams.set('skipCache', '1');

      const fetchPdfPromise = fetch(`/api/textbooks/resolve?${pdfParams.toString()}`, {
        signal: controller.signal,
      })
        .then(async (res) => {
          const json = await res.json();
          if (!controller.signal.aborted) {
            setPdfData(json);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setPdfLoading(false);
        });

      const fetchYtPromise = fetch(`/api/videos/lesson?${ytParams.toString()}`, {
        signal: controller.signal,
      })
        .then(async (res) => {
          const json = await res.json();
          if (!controller.signal.aborted && json.success) {
            const list: VerifiedLessonVideo[] = json.videos || [];
            setVideos(list);
            setVerificationMethod(json.verificationMethod || '');
            setActiveVideo(list[0] || null);
          }
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') {
            setVideos([]);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setVideosLoading(false);
        });

      await Promise.all([fetchPdfPromise, fetchYtPromise]);

      return () => {
        controller.abort();
      };
    },
    [boardCategory, classGrade, intermediateGroup, preferredLanguage, selectedState]
  );

  useEffect(() => {
    if (!activeLesson) return;
    let cancelled = false;
    const controller = new AbortController();

    setPdfLoading(true);
    setVideosLoading(true);
    setHiddenVideoIds({});

    const pdfParams = new URLSearchParams({
      state: selectedState,
      board: boardCategory,
      classLevel: classGrade,
      stream: intermediateGroup,
      subject: activeLesson.normalizedSubject,
      chapterNumber: String(activeLesson.chapterNumber),
      chapterTitle: activeLesson.chapterTitle,
      medium: preferredLanguage || 'English',
    });

    const ytParams = new URLSearchParams({
      state: selectedState,
      board: boardCategory,
      classLevel: classGrade,
      stream: intermediateGroup,
      subject: activeLesson.subject,
      chapterTitle: activeLesson.chapterTitle,
      topic: activeLesson.microTopics[0] || activeLesson.chapterTitle,
      language: preferredLanguage || 'English',
    });

    fetch(`/api/textbooks/resolve?${pdfParams.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) setPdfData(json);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPdfLoading(false);
      });

    fetch(`/api/videos/lesson?${ytParams.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) {
          const list: VerifiedLessonVideo[] = json.videos || [];
          setVideos(list);
          setVerificationMethod(json.verificationMethod || '');
          setActiveVideo(list[0] || null);
        }
      })
      .catch((err) => {
        if (!cancelled && err?.name !== 'AbortError') setVideos([]);
      })
      .finally(() => {
        if (!cancelled) setVideosLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeLesson, boardCategory, classGrade, intermediateGroup, preferredLanguage, selectedState]);

  const sendTextQuestion = useCallback(
    async (questionText: string) => {
      const clean = questionText.trim();
      if (!clean || isChatSending) return;

      setIsTutorOpen(true);
      setIsChatSending(true);
      setChatInput('');
      setRobotEmotion('thinking');
      setRobotSpeech(`Explaining ${clean.slice(0, 80)}...`);

      const userMsg: TutorChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: clean,
      };
      const assistantId = `a_${Date.now() + 1}`;
      const historyPayload = [...chatMessages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setChatMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantId, role: 'assistant', content: 'Thinking...' },
      ]);

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyPayload,
            mode: 'text',
            stream: true,
            language: preferredLanguage || 'English',
            studentContext: {
              state: selectedState,
              board: boardCategory,
              classLevel: classGrade,
              stream: intermediateGroup,
              subject: activeLesson?.subject || activeSubject,
              chapterTitle: activeLesson?.chapterTitle,
              pdfExcerpt: lessonExcerpt,
            },
          }),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || `AI error (HTTP ${res.status})`);
        }

        if (!res.body) throw new Error('Empty stream from AI tutor.');

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            try {
              const evt = JSON.parse(line.slice(6));
              if (evt.error) throw new Error(evt.error);
              if (evt.token) {
                accumulated += evt.token;
                setChatMessages((prev) =>
                  prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m))
                );
              }
            } catch (e: any) {
              if (e?.message && !e.message.includes('JSON')) throw e;
            }
          }
        }
        setRobotEmotion('celebrating');
      } catch (err: any) {
        setChatMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: `Unable to reach AI Tutor: ${err?.message || 'Unknown error'}`,
                }
              : m
          )
        );
        setRobotEmotion('idle');
      } finally {
        setIsChatSending(false);
      }
    },
    [
      activeLesson,
      activeSubject,
      boardCategory,
      chatMessages,
      classGrade,
      intermediateGroup,
      isChatSending,
      lessonExcerpt,
      preferredLanguage,
      selectedState,
      setRobotEmotion,
      setRobotSpeech,
    ]
  );

  // Auto-heal when a YouTube video fails at runtime
  const handleVideoError = (badVideoId: string) => {
    setHiddenVideoIds((prev) => ({ ...prev, [badVideoId]: true }));
    const replacement = videos.find((v) => v.videoId !== badVideoId && !hiddenVideoIds[v.videoId]);
    setActiveVideo(replacement || null);
    if (!replacement && activeLesson) {
      void loadLessonResources(activeLesson, true);
    }
  };

  const visibleVideos = videos.filter((v) => !hiddenVideoIds[v.videoId]);
  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const isLessonComplete = activeLesson
    ? completedIds[activeLesson.id] ?? activeLesson.isCompleted
    : false;

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 p-3 sm:p-6 text-[#1E2229]">
      {/* 1. TODAY'S LESSONS TOP STRIP */}
      <section className="rounded-2xl border-2 border-[#1E2229] bg-[#FFFFFF] p-4 sm:p-5 shadow-tactile space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#525866]">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EAE8E1] px-2.5 py-1 text-[#1E2229] border border-[#1E2229]/20">
                <Calendar className="h-3.5 w-3.5 text-[#C9644A]" />
                <span>{todayFormatted}</span>
              </span>
              <span className="rounded-lg bg-[#F6F5F0] px-2.5 py-1 border border-[#1E2229]/20">
                {selectedState} • {boardCategory === 'STATE_BOARD' ? 'State Board' : boardCategory} • {classGrade}
                {intermediateGroup && intermediateGroup !== 'GENERAL' ? ` (${intermediateGroup})` : ''}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1E2229]">
              Live Class Workspace: {activeLesson?.chapterTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                activeLesson &&
                setCompletedIds((prev) => ({
                  ...prev,
                  [activeLesson.id]: !isLessonComplete,
                }))
              }
              className={`tactile-btn px-3.5 py-2 text-xs gap-1.5 ${
                isLessonComplete
                  ? 'bg-[#4E876C] text-white'
                  : 'bg-[#F6F5F0] text-[#1E2229]'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isLessonComplete ? 'Lesson Completed' : 'Mark Lesson Complete'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTutorOpen((v) => !v)}
              className="tactile-btn bg-[#3B7A7A] text-white px-3.5 py-2 text-xs gap-1.5"
            >
              <MessageSquare className="h-4 w-4" />
              <span>{isTutorOpen ? 'Hide AI & Voice Tutor' : 'Ask AI / Voice Tutor'}</span>
            </button>
          </div>
        </div>

        {/* Switchable Today's Lesson Pills & Dual-Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-[#EAE8E1]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525866] mr-1">
              Today&apos;s Schedule:
            </span>
            {todayLessons.map((lesson, idx) => {
              const active = idx === selectedLessonIndex;
              const done = completedIds[lesson.id] ?? lesson.isCompleted;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => {
                    setSelectedLessonIndex(idx);
                    setActiveSubject(lesson.subject);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'border-[#1E2229] bg-[#C9644A] text-white shadow-tactile-sm'
                      : 'border-[#1E2229]/25 bg-[#F6F5F0] text-[#1E2229] hover:border-[#1E2229]'
                  }`}
                >
                  <span>
                    Lesson {idx + 1}: {lesson.subject} — {lesson.chapterTitle}
                  </span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {activeLinkedBook ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8F0EC] border border-[#2E6F5E]/30 px-2.5 py-1 text-[11px] font-bold text-[#2E6F5E]">
                <BookOpen className="h-3.5 w-3.5" />
                <span className="max-w-[190px] truncate">
                  Official Book Linked: {activeLinkedBook.title}
                </span>
              </span>
            ) : booksChecked ? (
              <button
                type="button"
                onClick={() => setPortalModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FEF7EA] border border-[#D99B26]/50 px-2.5 py-1 text-[11px] font-bold text-[#1E242B] hover:border-[#1E242B]"
              >
                <Globe className="h-3.5 w-3.5 text-[#C85A32]" />
                <span>Download Govt Book</span>
              </button>
            ) : null}

            {/* Dual-Mode Switcher: View Book vs AI Live Notes vs Split View (>= 1280px) */}
            <div className="inline-flex items-center rounded-xl border-2 border-[#1E2229] bg-[#F6F5F0] p-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  handleModeChange('BOOK_VIEW');
                  setIsFullscreenPdf(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  studyMode === 'BOOK_VIEW'
                    ? 'bg-[#C9644A] text-white'
                    : 'text-[#1E2229] hover:bg-[#EAE8E1]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>View Book</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleModeChange('AI_NOTES');
                  setIsFullscreenPdf(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  studyMode === 'AI_NOTES'
                    ? 'bg-[#2E6F5E] text-white'
                    : 'text-[#1E2229] hover:bg-[#EAE8E1]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI Live Notes</span>
              </button>

              {activeLinkedBook && (
                <button
                  type="button"
                  onClick={() => {
                    handleModeChange('SPLIT_VIEW');
                    setIsFullscreenPdf(false);
                  }}
                  className={`hidden xl:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                    studyMode === 'SPLIT_VIEW'
                      ? 'bg-[#1E2229] text-white'
                      : 'text-[#1E2229] hover:bg-[#EAE8E1]'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>Split View</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Hidden Non-Disruptive File Picker for Inline PDF Linking */}
        <input
          ref={inlineFileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            void handleInlineAttachPdfFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </section>

      {/* 2. MAIN WORKSPACE: DUAL-MODE BOOK VIEW & STREAMING AI LIVE NOTES + AI/VOICE TUTOR */}
      <div className={`grid grid-cols-1 ${isTutorOpen && !isFullscreenPdf ? 'lg:grid-cols-12' : ''} gap-6 items-start`}>
        {/* LEFT / PRIMARY: BOOK VIEWER & AI LIVE NOTES STAGE */}
        <div
          className={`${
            isTutorOpen && !isFullscreenPdf ? 'lg:col-span-8' : 'w-full'
          } space-y-5`}
        >
          <div
            className={`grid grid-cols-1 ${
              studyMode === 'SPLIT_VIEW' && activeLinkedBook ? 'xl:grid-cols-2' : ''
            } gap-5 items-start`}
          >
            {/* BOOK VIEW PANEL */}
            {(studyMode === 'BOOK_VIEW' || (studyMode === 'SPLIT_VIEW' && activeLinkedBook)) && (
              <div>
                {activeLinkedBook ? (
                  <BookPdfViewer
                    book={activeLinkedBook}
                    allSubjectBooks={linkedBooks}
                    onSelectBook={(id) => setSelectedBookId(id)}
                    onBookmarksChanged={() => void refreshMatchingBooks()}
                    onExplainPageWithAi={(pageNumber, pageText) => {
                      setGroundedPage({ pageNumber, pageText });
                      if (studyMode === 'BOOK_VIEW') {
                        setStudyMode('AI_NOTES');
                      }
                    }}
                  />
                ) : (
                  /* Inline Empty Book State (Zero Class Interruption) */
                  <div className="rounded-2xl border-2 border-[#1E2229] bg-[#FFFFFF] p-6 sm:p-8 shadow-tactile space-y-4">
                    <div className="flex flex-col items-center text-center space-y-3 max-w-lg mx-auto">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#1E2229] bg-[#FAF8F2]">
                        <BookOpen className="h-6 w-6 text-[#C85A32]" />
                      </div>
                      <h2 className="text-lg font-extrabold text-[#1E242B]">
                        No {activeLesson?.normalizedSubject} Textbook Attached Yet
                      </h2>
                      <p className="text-xs text-[#4A5562] leading-relaxed">
                        Download your official government textbook for{' '}
                        <strong>
                          {boardCategory === 'STATE_BOARD' ? `${selectedState} State Board` : boardCategory} •{' '}
                          {classGrade}
                        </strong>{' '}
                        directly from the official portal, then attach the PDF right here without interrupting today&apos;s Live Class.
                      </p>

                      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setPortalModalOpen(true)}
                          className="tactile-btn bg-[#C85A32] text-white px-4 py-2 text-xs gap-1.5"
                        >
                          <Globe className="h-4 w-4" />
                          <span>Download from Official Govt Portal</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => inlineFileInputRef.current?.click()}
                          disabled={attachingPdf}
                          className="tactile-btn bg-[#2E6F5E] text-white px-4 py-2 text-xs gap-1.5"
                        >
                          {attachingPdf ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <FileUp className="h-4 w-4" />
                          )}
                          <span>Attach Downloaded PDF</span>
                        </button>

                        <Link
                          href="/books/library"
                          className="tactile-btn bg-[#FAF8F2] text-[#1E242B] px-3.5 py-2 text-xs"
                        >
                          Open My Books Library
                        </Link>
                      </div>

                      {attachError && (
                        <div className="w-full rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2 text-left">
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>{attachError}</span>
                        </div>
                      )}

                      {pdfData?.officialPortalUrl && (
                        <div className="pt-2 border-t border-[#D8D2C5] w-full flex flex-wrap items-center justify-center gap-3 text-[11px]">
                          <a
                            href={pdfData.officialPortalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[#2E6F5E] underline inline-flex items-center gap-1"
                          >
                            <span>Direct Official Portal ({pdfData.officialPortalUrl})</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          {pdfData.streamUrl && (
                            <button
                              type="button"
                              onClick={() => setShowGovtRefStream((v) => !v)}
                              className="font-bold text-[#4A5562] underline"
                            >
                              {showGovtRefStream ? 'Hide NCERT Preview' : 'Preview Official Reference Chapter'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {showGovtRefStream && pdfData?.streamUrl && (
                      <div className="pt-3">
                        <PdfViewer
                          pdfData={pdfData}
                          resolving={pdfLoading}
                          fallbackTitle={`${activeLesson?.subject || activeSubject} — ${activeLesson?.chapterTitle || ''}`}
                          onRetryResolve={() => activeLesson && void loadLessonResources(activeLesson)}
                          isFullscreen={isFullscreenPdf}
                          onToggleFullscreen={() => setIsFullscreenPdf((f) => !f)}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* AI LIVE NOTES PANEL (Automatic Fallback + Manual Toggle) */}
            {(studyMode === 'AI_NOTES' || (studyMode === 'SPLIT_VIEW' && activeLinkedBook)) && (
              <AiLiveNotesPanel
                sessionId={sessionId}
                board={(normalizedProfile.board === 'State Board'
                  ? 'STATE_BOARD'
                  : normalizedProfile.board === 'ICSE'
                  ? 'ICSE'
                  : 'CBSE') as EducationBoard}
                stateName={normalizedProfile.state}
                classLevel={normalizedProfile.classLevel}
                stream={normalizedProfile.stream}
                medium={preferredLanguage || 'English'}
                subject={activeLesson?.normalizedSubject || activeSubject}
                chapter={activeLesson?.chapterTitle || ''}
                topic={activeLesson?.microTopics?.[0] || activeLesson?.chapterTitle || ''}
                hasLinkedBook={Boolean(activeLinkedBook)}
                groundedPage={groundedPage}
                onClearGroundedPage={() => setGroundedPage(null)}
                onOpenPortalRedirect={() => setPortalModalOpen(true)}
                onAttachLocalPdf={() => inlineFileInputRef.current?.click()}
              />
            )}
          </div>
        </div>

        {/* RIGHT SIDEBAR: CONTEXT-AWARE AI CHAT & VOICE AGENT */}
        {isTutorOpen && !isFullscreenPdf && (
          <aside className="lg:col-span-4 rounded-2xl border-2 border-[#1E2229] bg-[#FFFFFF] p-4 shadow-tactile flex flex-col h-[645px]">
            <div className="flex items-center justify-between border-b border-[#EAE8E1] pb-3 mb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#1E2229] flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#3B7A7A]" />
                  <span>Lesson AI &amp; Voice Tutor</span>
                </h3>
                <p className="text-[11px] text-[#525866] truncate max-w-[240px]">
                  Bound to: {activeLesson?.chapterTitle}
                </p>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold border ${
                  voiceAgent.agentState === 'listening'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 animate-pulse'
                    : voiceAgent.agentState === 'speaking'
                    ? 'bg-teal-50 text-teal-800 border-teal-300'
                    : voiceAgent.agentState === 'error'
                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                    : 'bg-[#F6F5F0] text-[#525866] border-[#EAE8E1]'
                }`}
              >
                {voiceAgent.agentState.toUpperCase()}
              </span>
            </div>

            {/* Quick Voice Action Bar (Gemini Live Native Audio + Browser STT Fallback) */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {liveVoice.connected ? (
                <>
                  <button
                    type="button"
                    onClick={liveVoice.disconnect}
                    className="tactile-btn bg-[#C9644A] text-white px-3 py-1.5 text-xs gap-1.5 flex-1"
                  >
                    <MicOff className="h-3.5 w-3.5" />
                    <span>Stop Live Voice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => liveVoice.setIsMuted(!liveVoice.isMuted)}
                    className="tactile-btn bg-[#F6F5F0] text-[#1E2229] px-2.5 py-1.5 text-xs"
                  >
                    {liveVoice.isMuted ? 'Unmute' : 'Mute'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    void liveVoice.connect({
                      chapterTitle: activeLesson?.chapterTitle,
                      pdfExcerpt: lessonExcerpt,
                    })
                  }
                  disabled={liveVoice.status === 'connecting'}
                  className="tactile-btn bg-[#3B7A7A] text-white px-3 py-1.5 text-xs gap-1.5 flex-1"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>
                    {liveVoice.status === 'connecting' ? 'Connecting Live...' : 'Start Gemini Live Voice'}
                  </span>
                </button>
              )}

              {voiceAgent.agentState === 'listening' ? (
                <button
                  type="button"
                  onClick={voiceAgent.stopListening}
                  className="tactile-btn bg-[#C9644A] text-white px-2.5 py-1.5 text-xs gap-1"
                >
                  <MicOff className="h-3.5 w-3.5" />
                  <span>Stop STT</span>
                </button>
              ) : (
                !liveVoice.connected && (
                  <button
                    type="button"
                    onClick={() => void voiceAgent.startListening()}
                    disabled={voiceAgent.agentState === 'thinking'}
                    className="tactile-btn bg-[#F6F5F0] text-[#1E2229] px-2.5 py-1.5 text-xs gap-1"
                    title="Quick push-to-ask via browser Speech Recognition"
                  >
                    <Mic className="h-3.5 w-3.5 text-[#3B7A7A]" />
                    <span>Quick STT</span>
                  </button>
                )
              )}

              {voiceAgent.agentState === 'speaking' && (
                <button
                  type="button"
                  onClick={voiceAgent.stopSpeaking}
                  className="tactile-btn bg-rose-50 text-rose-800 px-3 py-1.5 text-xs gap-1"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop Voice</span>
                </button>
              )}
            </div>

            {(liveVoice.liveUserDraft || liveVoice.liveAssistantDraft) && (
              <div className="mb-2 rounded-lg bg-[#F6F5F0] border border-[#3B7A7A]/40 px-2.5 py-1.5 text-[11px] text-[#1E2229] space-y-0.5">
                {liveVoice.liveUserDraft && (
                  <div><strong>You:</strong> {liveVoice.liveUserDraft}</div>
                )}
                {liveVoice.liveAssistantDraft && (
                  <div><strong>Tutor:</strong> {liveVoice.liveAssistantDraft}</div>
                )}
              </div>
            )}

            {liveVoice.errorMessage && (
              <div className="mb-2 rounded-lg bg-rose-50 border border-rose-300 px-2.5 py-1.5 text-[11px] font-semibold text-rose-800">
                {liveVoice.errorMessage}
              </div>
            )}

            {voiceAgent.interimTranscript && (
              <div className="mb-2 rounded-lg bg-[#F6F5F0] border border-[#3B7A7A]/40 px-2.5 py-1.5 text-[11px] font-semibold text-[#1E2229]">
                Hearing: {voiceAgent.interimTranscript}
              </div>
            )}

            {voiceAgent.errorMessage && (
              <div className="mb-2 rounded-lg bg-rose-50 border border-rose-300 px-2.5 py-1.5 text-[11px] font-semibold text-rose-800">
                {voiceAgent.errorMessage}
              </div>
            )}

            {/* Quick Lesson Prompts */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              <button
                type="button"
                onClick={() => void sendTextQuestion(`Explain "${activeLesson?.chapterTitle}" simply step by step.`)}
                className="rounded-lg border border-[#1E2229]/20 bg-[#F6F5F0] hover:bg-[#EAE8E1] px-2.5 py-1 text-[10.5px] font-bold text-[#1E2229] cursor-pointer"
              >
                Explain This Lesson
              </button>
              <button
                type="button"
                onClick={() => void sendTextQuestion(`Give me 3 practice questions on "${activeLesson?.chapterTitle}".`)}
                className="rounded-lg border border-[#1E2229]/20 bg-[#F6F5F0] hover:bg-[#EAE8E1] px-2.5 py-1 text-[10.5px] font-bold text-[#1E2229] cursor-pointer"
              >
                Quick Practice Quiz
              </button>
            </div>

            {/* Chat Transcript */}
            <div ref={chatScrollRef} className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {chatMessages.length === 0 ? (
                <div className="rounded-xl bg-[#F6F5F0] p-4 text-xs text-[#525866] leading-relaxed">
                  Ask anything about <strong>{activeLesson?.chapterTitle}</strong> by voice or text. Answers stay grounded in your {boardCategory} {classGrade} curriculum.
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-3 text-xs leading-relaxed border ${
                      msg.role === 'user'
                        ? 'bg-[#EAE8E1] border-[#1E2229]/30 ml-4 text-[#1E2229]'
                        : 'bg-[#F6F5F0] border-[#3B7A7A]/40 mr-2 text-[#1E2229]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-[#525866] mb-1">
                      <span>{msg.role === 'user' ? 'You' : 'Study Buddy AI'}</span>
                      {msg.role === 'assistant' && (
                        <button
                          type="button"
                          onClick={() => voiceAgent.speakText(msg.content)}
                          className="inline-flex items-center gap-1 text-[#3B7A7A] hover:underline"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>Listen</span>
                        </button>
                      )}
                    </div>
                    <LessonMarkdownBody content={msg.content} compact />
                  </div>
                ))
              )}
            </div>

            {/* Text Chat Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendTextQuestion(chatInput);
              }}
              className="flex items-center gap-2 pt-3 border-t border-[#EAE8E1] mt-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about this chapter..."
                className="flex-1 rounded-xl border-2 border-[#1E2229] bg-[#F6F5F0] px-3 py-2 text-xs text-[#1E2229] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isChatSending || !chatInput.trim()}
                className="tactile-btn bg-[#3B7A7A] text-white px-3 py-2 text-xs disabled:opacity-50"
              >
                {isChatSending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* 3. VERIFIED TOPIC-SPECIFIC YOUTUBE VIDEOS SECTION (DIRECTLY BELOW PDF) */}
      <section className="rounded-2xl border-2 border-[#1E2229] bg-[#FFFFFF] p-4 sm:p-6 shadow-tactile space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EAE8E1] pb-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E2229] flex items-center gap-2">
              <Youtube className="h-5 w-5 text-[#C9644A]" />
              <span>Watch &amp; Learn: Topic Videos</span>
            </h2>
            <p className="text-xs text-[#525866]">
              Verified embeddable explanations &amp; tutorials for {classGrade} {activeLesson?.subject} — {activeLesson?.chapterTitle}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {verificationMethod && (
              <span className="rounded-lg bg-emerald-50 border border-emerald-300 px-2.5 py-1 text-[10.5px] font-bold text-emerald-800">
                Live Verified ({verificationMethod === 'youtube_data_api_v3' ? 'YouTube Data API' : 'YouTube oEmbed'})
              </span>
            )}
            <button
              type="button"
              onClick={() => activeLesson && void loadLessonResources(activeLesson, true)}
              className="tactile-btn bg-[#F6F5F0] text-[#1E2229] px-3 py-1.5 text-xs gap-1"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh Videos</span>
            </button>
          </div>
        </div>

        {videosLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-56 rounded-xl bg-[#EAE8E1] animate-pulse border border-[#1E2229]/15" />
            ))}
          </div>
        ) : visibleVideos.length === 0 ? (
          <div className="rounded-xl bg-[#F6F5F0] border border-[#EAE8E1] p-6 text-center text-xs text-[#525866]">
            No verified embeddable YouTube tutorials were returned right now. Click Refresh Videos to retry.
          </div>
        ) : (
          <div className="space-y-5">
            {/* Spotlight Inline Responsive Player */}
            {activeVideo && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 rounded-2xl border-2 border-[#1E2229] bg-[#F6F5F0] p-4">
                <div className="lg:col-span-8">
                  <div className="aspect-video w-full overflow-hidden rounded-xl border-2 border-[#1E2229] bg-black">
                    <iframe
                      key={activeVideo.videoId}
                      src={activeVideo.embedUrl}
                      title={activeVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full border-0"
                      onError={() => handleVideoError(activeVideo.videoId)}
                    />
                  </div>
                </div>
                <div className="lg:col-span-4 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <span className="inline-block rounded-md bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[10px] font-extrabold text-emerald-900">
                      {activeVideo.matchReason}
                    </span>
                    <h3 className="text-sm font-extrabold text-[#1E2229] leading-snug">
                      {activeVideo.title}
                    </h3>
                    <p className="text-xs font-bold text-[#525866]">
                      Channel: {activeVideo.channelTitle} • {activeVideo.durationFormatted}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={activeVideo.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tactile-btn bg-white text-[#1E2229] px-3 py-2 text-xs gap-1.5"
                    >
                      <span>Open on YouTube</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        void sendTextQuestion(
                          `Summarize the key exam points for "${activeLesson?.chapterTitle}" related to the video "${activeVideo.title}".`
                        )
                      }
                      className="tactile-btn bg-[#3B7A7A] text-white px-3 py-2 text-xs gap-1.5"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Ask AI About This Topic</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Verified Video Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleVideos.map((video) => {
                const isPlaying = activeVideo?.videoId === video.videoId;
                return (
                  <div
                    key={video.videoId}
                    className={`rounded-xl border-2 overflow-hidden bg-[#F6F5F0] flex flex-col justify-between transition-all ${
                      isPlaying
                        ? 'border-[#C9644A] ring-2 ring-[#C9644A]'
                        : 'border-[#1E2229]/30 hover:border-[#1E2229]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveVideo(video)}
                      className="relative aspect-video w-full bg-[#1E2229] overflow-hidden group text-left cursor-pointer"
                    >
                      <img
                        src={video.thumbnailUrl}
                        alt={video.title}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                        onError={() => handleVideoError(video.videoId)}
                      />
                      <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {video.durationFormatted}
                      </span>
                      <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/10 transition-colors">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C9644A] text-white border-2 border-white shadow">
                          <Play className="h-4 w-4 fill-white ml-0.5" />
                        </span>
                      </div>
                    </button>

                    <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-[10px] font-bold text-emerald-800 mb-0.5">
                          Explains Today&apos;s Topic
                        </div>
                        <h4 className="text-xs font-extrabold text-[#1E2229] line-clamp-2 leading-snug">
                          {video.title}
                        </h4>
                        <p className="text-[11px] text-[#525866] mt-1">{video.channelTitle}</p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EAE8E1]">
                        <a
                          href={video.watchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold text-[#1E2229] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Open on YouTube</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            void sendTextQuestion(
                              `Explain "${activeLesson?.chapterTitle}" covering "${video.title}".`
                            )
                          }
                          className="text-[11px] font-bold text-[#3B7A7A] hover:underline cursor-pointer"
                        >
                          Ask AI
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Inline Official Government Portal Modal (Never interrupts live class state) */}
      {portalModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-5xl rounded-2xl border-2 border-[#1E242B] bg-[#F7F4EB] p-4 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#D8D2C5] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#1E242B]">
                  Download Official Textbook &amp; Attach to Live Class
                </h2>
                <p className="text-xs text-[#4A5562]">
                  Your Live Class remains open in the background while you download from the official government portal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPortalModalOpen(false)}
                className="rounded-lg border border-[#1E242B] bg-white p-1.5 text-[#1E242B]"
                aria-label="Close Portal Gateway"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <OfficialPortalGateway
              compact
              defaultSubject={activeLesson?.normalizedSubject || activeSubject}
              onBookImported={(newBookId) => {
                setPortalModalOpen(false);
                void refreshMatchingBooks().then(() => {
                  setSelectedBookId(newBookId);
                  setStudyMode('BOOK_VIEW');
                  setLiveClassPreferredMode('BOOK_VIEW');
                });
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

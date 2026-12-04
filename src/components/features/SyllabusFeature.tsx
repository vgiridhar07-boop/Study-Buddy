'use client';

import React, { useState, useEffect } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { FullSyllabusExplorer } from './FullSyllabusExplorer';
import {
  MASTER_CURRICULUM_LESSONS,
  STATE_EDUCATION_DIRECTORY,
  getStructuredLessonNote,
} from '@/data/masterIndiaSyllabusAndNotes';
import {
  Search,
  Globe,
  CheckCircle,
  ExternalLink,
  BookmarkPlus,
  BookOpen,
  Layers,
  AlertCircle,
  Loader2,
  Sparkles,
  Download,
  Filter,
  CheckSquare,
  Square,
  FileText,
  RotateCcw,
} from 'lucide-react';

export const SyllabusFeature: React.FC = () => {
  const {
    selectedState,
    boardCategory,
    classGrade,
    activeSubject,
    academicYear,
    addNote,
    setSelectedState,
    setBoardCategory,
    setClassGrade,
    setActiveSubject,
  } = useStudyStore();

  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  // Active Mode: 'FULL_EXPLORER' | 'AUTO_CURRICULUM' | 'LIVE_WEB_SEARCH'
  const [activeMode, setActiveMode] = useState<'FULL_EXPLORER' | 'AUTO_CURRICULUM' | 'LIVE_WEB_SEARCH'>('FULL_EXPLORER');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Active Lesson Preview State
  const [previewChapter, setPreviewChapter] = useState<string | null>(null);

  // Live Web Search State
  const [isWebSearching, setIsWebSearching] = useState(false);
  const [searchData, setSearchData] = useState<any>(null);

  // Resolve Master Chapters for active class and subject
  const resolvedClassKey = MASTER_CURRICULUM_LESSONS[classGrade] ? classGrade : 'Class 10';
  const subjectsMap = MASTER_CURRICULUM_LESSONS[resolvedClassKey] || {};
  const masterChapters = subjectsMap[activeSubject] || [];

  // Filtered chapters based on search query
  const filteredChapters = masterChapters.filter((ch) => {
    if (!searchQuery.trim()) return true;
    const kw = searchQuery.toLowerCase();
    return (
      ch.title.toLowerCase().includes(kw) ||
      (ch.unitTitle && ch.unitTitle.toLowerCase().includes(kw)) ||
      (ch.subtopics && ch.subtopics.some((st: string) => st.toLowerCase().includes(kw))) ||
      (ch.subTopics && ch.subTopics.some((st: string) => st.toLowerCase().includes(kw)))
    );
  });

  // Default preview chapter
  useEffect(() => {
    if (filteredChapters.length > 0 && !previewChapter) {
      setPreviewChapter(filteredChapters[0].title);
    }
  }, [filteredChapters, previewChapter]);

  // Live Web Search Handler
  const handlePerformWebSearch = async (queryText?: string) => {
    setIsWebSearching(true);
    setSaveSuccess(null);
    setActiveMode('LIVE_WEB_SEARCH');
    setRobotEmotion('searching');
    setRobotSpeech(
      `Searching official ${selectedState} (${boardCategory}) portals for ${classGrade} ${activeSubject}...`
    );

    try {
      const res = await fetch('/api/academic-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state: selectedState,
          boardCategory,
          classGrade,
          subject: activeSubject,
          topicQuery: queryText || searchQuery || undefined,
          academicYear,
        }),
      });

      if (!res.ok) throw new Error('Search failed');
      const json = await res.json();
      setSearchData(json.data);

      setRobotEmotion('celebrating');
      setRobotSpeech(
        `Verified curriculum found for ${selectedState} (${boardCategory}). Live sources and notes loaded.`
      );
    } catch (err) {
      setRobotEmotion('idle');
      setRobotSpeech('Could not complete live search. Showing cached board curriculum.');
    } finally {
      setIsWebSearching(false);
    }
  };

  // Toggle selection for bulk download
  const handleToggleSelectChapter = (title: string) => {
    setSelectedChapters((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  const handleSelectAll = () => {
    if (selectedChapters.length === filteredChapters.length) {
      setSelectedChapters([]);
    } else {
      setSelectedChapters(filteredChapters.map((c) => c.title));
    }
  };

  // Download Handler (calls /api/notes/download)
  const handleDownloadNotes = async (format: 'markdown' | 'html' = 'markdown') => {
    setIsDownloading(true);
    setRobotEmotion('thinking');
    setRobotSpeech(`Compiling ${selectedChapters.length > 0 ? selectedChapters.length : 'all'} verified lesson notes into ${format.toUpperCase()}...`);

    try {
      const titles = selectedChapters.length > 0 ? selectedChapters : filteredChapters.map((c) => c.title);
      const res = await fetch('/api/notes/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state: selectedState,
          boardCategory,
          classGrade,
          subject: activeSubject,
          chapterTitles: titles,
          format,
        }),
      });

      if (!res.ok) throw new Error('Download failed');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeSubject.replace(/\s+/g, '_')}_${classGrade.replace(/\s+/g, '_')}_Notes.${format === 'markdown' ? 'md' : 'html'}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setDownloadSuccess(`Downloaded notes bundle for ${titles.length} chapters!`);
      setRobotEmotion('celebrating');
      setRobotSpeech(`Downloaded your complete ${activeSubject} notes bundle!`);
      setTimeout(() => setDownloadSuccess(null), 4000);
    } catch (err: any) {
      alert('Could not download notes: ' + err.message);
    } finally {
      setIsDownloading(false);
    }
  };

  // Save current structured note to Vault
  const handleSaveStructuredNoteToVault = (title: string) => {
    const note = getStructuredLessonNote(selectedState, boardCategory, classGrade, activeSubject, title);
    addNote({
      title: note.title,
      contentMarkdown: note.contentMarkdown,
      tags: ['Syllabus Notes', boardCategory, activeSubject, classGrade],
      state: selectedState,
      boardCategory,
      classGrade,
      subject: activeSubject,
      chapter: title,
      sourceUrl: note.officialSources[0]?.url,
    });

    setSaveSuccess(`Saved "${note.title}" into your Vault Locker!`);
    setRobotEmotion('celebrating');
    setRobotSpeech(`Saved note into your Vault! Accessible offline and in the 3D book world.`);
    setTimeout(() => setSaveSuccess(null), 3500);
  };

  // Preview Note Content
  const activeNoteData = previewChapter
    ? getStructuredLessonNote(selectedState, boardCategory, classGrade, activeSubject, previewChapter)
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 animate-fade-in">
      {/* Top Banner (Matte Harbor Blue #3D6B88) */}
      <div className="rounded-2xl border-2 border-charcoal bg-book-harbor p-6 text-white shadow-tactile">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-lg border-2 border-charcoal bg-cotton px-3 py-1 text-xs font-bold text-charcoal mb-2">
              Book 1: All-India Syllabus & Master Notes Hub
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Syllabus & Lesson Notes: {selectedState}
            </h1>
            <p className="text-xs sm:text-sm text-alabaster/90 mt-1">
              {boardCategory} • {classGrade} • {activeSubject} • Pre-seeded official curriculum + live Web Search
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleDownloadNotes('markdown')}
              disabled={isDownloading}
              className="tactile-btn bg-cotton px-4 py-2 text-xs text-charcoal gap-1.5"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin text-charcoal" />
              ) : (
                <Download className="h-4 w-4 text-book-harbor" />
              )}
              <span>Download Notes (.md)</span>
            </button>

            <button
              onClick={() => handlePerformWebSearch()}
              disabled={isWebSearching}
              className="tactile-btn bg-book-amber px-4 py-2 text-xs text-white gap-1.5"
            >
              {isWebSearching ? (
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              ) : (
                <Globe className="h-4 w-4" />
              )}
              <span>Live Portals Sync</span>
            </button>
          </div>
        </div>
      </div>

      {/* Global Education System & State Override Switcher ("Browse Anywhere in the World") */}
      <div className="storybook-card p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-pewter pb-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-charcoal flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-book-harbor" />
            <span>Zero-Click Smart Filter & Global Switcher</span>
          </span>
          <span className="text-[11px] text-charcoal-muted">
            Auto-filtered to your active state. You can override anytime to browse any state!
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* State Selector */}
          <div>
            <label className="text-[10px] font-bold text-charcoal-muted uppercase">
              State / UT
            </label>
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-full mt-1 rounded-lg border-2 border-pewter bg-alabaster px-2.5 py-1.5 text-xs font-bold text-charcoal focus:border-charcoal focus:outline-none"
            >
              {Object.keys(STATE_EDUCATION_DIRECTORY).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Board Selector */}
          <div>
            <label className="text-[10px] font-bold text-charcoal-muted uppercase">
              Board / System
            </label>
            <select
              value={boardCategory}
              onChange={(e) => setBoardCategory(e.target.value as any)}
              className="w-full mt-1 rounded-lg border-2 border-pewter bg-alabaster px-2.5 py-1.5 text-xs font-bold text-charcoal focus:border-charcoal focus:outline-none"
            >
              <option value="State Board">State Board</option>
              <option value="CBSE">CBSE (National)</option>
              <option value="ICSE">ICSE / ISC</option>
            </select>
          </div>

          {/* Class / Year Selector */}
          <div>
            <label className="text-[10px] font-bold text-charcoal-muted uppercase">
              Class / Level
            </label>
            <select
              value={classGrade}
              onChange={(e) => setClassGrade(e.target.value)}
              className="w-full mt-1 rounded-lg border-2 border-pewter bg-alabaster px-2.5 py-1.5 text-xs font-bold text-charcoal focus:border-charcoal focus:outline-none"
            >
              {Object.keys(MASTER_CURRICULUM_LESSONS).map((cg) => (
                <option key={cg} value={cg}>
                  {cg}
                </option>
              ))}
            </select>
          </div>

          {/* Subject Selector */}
          <div>
            <label className="text-[10px] font-bold text-charcoal-muted uppercase">
              Subject
            </label>
            <select
              value={activeSubject}
              onChange={(e) => setActiveSubject(e.target.value)}
              className="w-full mt-1 rounded-lg border-2 border-pewter bg-alabaster px-2.5 py-1.5 text-xs font-bold text-charcoal focus:border-charcoal focus:outline-none"
            >
              {Object.keys(subjectsMap).map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Mode Switcher Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setActiveMode('FULL_EXPLORER')}
            className={`tactile-btn px-4 py-2 text-xs gap-1.5 cursor-pointer ${
              activeMode === 'FULL_EXPLORER'
                ? 'bg-book-harbor text-white font-bold'
                : 'bg-cotton text-charcoal'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Complete Multi-Subject Explorer (RAM)</span>
          </button>

          <button
            onClick={() => setActiveMode('AUTO_CURRICULUM')}
            className={`tactile-btn px-4 py-2 text-xs gap-1.5 cursor-pointer ${
              activeMode === 'AUTO_CURRICULUM'
                ? 'bg-book-harbor text-white font-bold'
                : 'bg-cotton text-charcoal'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>Single Subject Notes ({masterChapters.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveMode('LIVE_WEB_SEARCH');
              if (!searchData) handlePerformWebSearch();
            }}
            className={`tactile-btn px-4 py-2 text-xs gap-1.5 cursor-pointer ${
              activeMode === 'LIVE_WEB_SEARCH'
                ? 'bg-book-amber text-white font-bold'
                : 'bg-cotton text-charcoal'
            }`}
          >
            <Globe className="h-4 w-4" />
            <span>Live Government Portals Search</span>
          </button>
        </div>

        {/* Search Input (for Single Subject view) */}
        {activeMode === 'AUTO_CURRICULUM' && (
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-charcoal-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chapters or topics..."
              className="w-full rounded-xl border-2 border-pewter bg-alabaster py-1.5 pl-9 pr-3 text-xs font-medium text-charcoal placeholder-charcoal-muted focus:border-charcoal focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Alerts */}
      {saveSuccess && (
        <div className="rounded-xl border-2 border-book-sage bg-pebble p-3 text-xs font-bold text-book-sage flex items-center gap-2 shadow-tactile-sm">
          <CheckCircle className="h-4 w-4 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {downloadSuccess && (
        <div className="rounded-xl border-2 border-book-harbor bg-pebble p-3 text-xs font-bold text-book-harbor flex items-center gap-2 shadow-tactile-sm">
          <CheckCircle className="h-4 w-4 shrink-0" />
          <span>{downloadSuccess}</span>
        </div>
      )}

      {/* MODE 0: FULL VISUAL SYLLABUS EXPLORER (ALL SUBJECTS & IN-BROWSER MEMORY) */}
      {activeMode === 'FULL_EXPLORER' && (
        <FullSyllabusExplorer />
      )}

      {/* MODE 1: MASTER CURRICULUM & STRUCTURED NOTES */}
      {activeMode === 'AUTO_CURRICULUM' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Chapter List & Bulk Download Selection */}
          <div className="space-y-4">
            <StorybookCard className="p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-pewter pb-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSelectAll}
                    className="tactile-btn h-6 w-6 rounded text-xs p-0 flex items-center justify-center bg-cotton text-charcoal"
                    title="Select All for Download"
                  >
                    {selectedChapters.length === filteredChapters.length ? (
                      <CheckSquare className="h-3.5 w-3.5 text-book-harbor" />
                    ) : (
                      <Square className="h-3.5 w-3.5 text-charcoal-muted" />
                    )}
                  </button>
                  <span className="text-xs font-extrabold text-charcoal">
                    Chapters ({filteredChapters.length})
                  </span>
                </div>

                {selectedChapters.length > 0 && (
                  <button
                    onClick={() => handleDownloadNotes('markdown')}
                    className="rounded bg-book-harbor px-2 py-0.5 text-[10px] font-bold text-white"
                  >
                    Download Selected ({selectedChapters.length})
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                {filteredChapters.map((ch) => {
                  const isSelected = selectedChapters.includes(ch.title);
                  const isPreview = previewChapter === ch.title;

                  return (
                    <div
                      key={ch.chapterNumber}
                      onClick={() => setPreviewChapter(ch.title)}
                      className={`storybook-sheet p-3 cursor-pointer transition-all flex items-start gap-2.5 ${
                        isPreview
                          ? 'border-book-harbor ring-2 ring-book-harbor bg-cotton'
                          : 'hover:border-charcoal'
                      }`}
                    >
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSelectChapter(ch.title);
                        }}
                        className="mt-0.5 shrink-0 text-charcoal-muted hover:text-charcoal"
                      >
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-book-harbor" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-book-harbor">
                            Ch {ch.chapterNumber}
                          </span>
                          <span className="text-[9px] text-charcoal-muted">
                            {ch.recommendedDays} days
                          </span>
                        </div>
                        <div className="text-xs font-extrabold text-charcoal leading-snug line-clamp-1 mt-0.5">
                          {ch.title}
                        </div>
                        <div className="text-[10px] text-charcoal-muted line-clamp-1">
                          {ch.unitTitle}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </StorybookCard>
          </div>

          {/* Right 2 Columns: Full Structured Lesson Note Viewer */}
          <div className="lg:col-span-2 space-y-4">
            {activeNoteData ? (
              <StorybookCard className="p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-pewter pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-book-harbor px-2 py-0.5 text-[10px] font-black uppercase text-white">
                        Verified Note
                      </span>
                      <span className="text-xs font-bold text-charcoal-muted">
                        {classGrade} • {activeSubject}
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-charcoal mt-1">
                      {activeNoteData.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleSaveStructuredNoteToVault(previewChapter!)}
                      className="tactile-btn bg-book-sage px-3.5 py-2 text-xs text-white gap-1.5"
                    >
                      <BookmarkPlus className="h-4 w-4" />
                      <span>Save to Vault</span>
                    </button>
                    <button
                      onClick={() => handleDownloadNotes('markdown')}
                      className="tactile-btn bg-cotton px-3 py-2 text-xs text-charcoal gap-1.5"
                    >
                      <Download className="h-4 w-4 text-book-harbor" />
                      <span>Export</span>
                    </button>
                  </div>
                </div>

                {/* Lesson Markdown Content */}
                <div className="storybook-sheet p-5 font-sans text-xs text-charcoal leading-relaxed whitespace-pre-wrap">
                  {activeNoteData.contentMarkdown}
                </div>

                {/* Key Formulas Section */}
                {activeNoteData.keyFormulas && activeNoteData.keyFormulas.length > 0 && (
                  <div className="rounded-xl border-2 border-pewter bg-alabaster p-4 space-y-2">
                    <h3 className="text-xs font-extrabold text-charcoal uppercase tracking-wider">
                      Key Formulas & First Principles:
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeNoteData.keyFormulas.map((formula, idx) => (
                        <div
                          key={idx}
                          className="font-mono text-xs text-book-harbor bg-cotton p-2.5 rounded-lg border border-pewter font-bold"
                        >
                          {formula}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Examiner Warnings & Pitfalls */}
                {activeNoteData.examPitfalls && (
                  <div className="rounded-xl border-2 border-book-clay bg-pebble/60 p-4 space-y-1.5">
                    <div className="text-xs font-extrabold text-book-clay uppercase tracking-wider flex items-center gap-1.5">
                      <AlertCircle className="h-4 w-4" />
                      <span>Examiner Warning & Board Traps</span>
                    </div>
                    <p className="text-xs text-charcoal leading-relaxed">
                      {activeNoteData.examPitfalls}
                    </p>
                  </div>
                )}

                {/* Previous Year Question Sample */}
                {activeNoteData.pyqSample && (
                  <div className="rounded-xl border-2 border-book-amber bg-alabaster p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-charcoal uppercase tracking-wider">
                        Board PYQ Sample
                      </span>
                      <span className="rounded bg-book-amber px-2 py-0.5 text-[10px] font-bold text-white">
                        {activeNoteData.pyqSample.marks} Marks
                      </span>
                    </div>
                    <div className="text-xs font-bold text-charcoal">
                      {activeNoteData.pyqSample.question}
                    </div>
                    <div className="text-[11px] text-charcoal-muted border-t border-pewter pt-2">
                      <strong>Marking Rubric: </strong>
                      {activeNoteData.pyqSample.markingRubric}
                    </div>
                  </div>
                )}
              </StorybookCard>
            ) : (
              <StorybookCard className="p-8 text-center text-charcoal-muted">
                Select a chapter from the left to read verified lesson notes.
              </StorybookCard>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: LIVE WEB SEARCH RESULTS */}
      {activeMode === 'LIVE_WEB_SEARCH' && searchData && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Official Sources & Curriculum Units */}
          <div className="space-y-4">
            <StorybookCard className="p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-charcoal flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-book-harbor" />
                <span>Verified Source Links</span>
              </h3>
              <div className="space-y-2">
                {searchData.officialSources?.map((src: any, i: number) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="storybook-sheet p-2.5 flex items-start justify-between gap-2 hover:border-charcoal transition-all block group"
                  >
                    <div>
                      <div className="text-xs font-bold text-charcoal group-hover:text-book-harbor">
                        {src.title}
                      </div>
                      <div className="text-[10px] text-charcoal-muted mt-0.5">
                        Verified: {src.verifiedDate}
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-charcoal-muted shrink-0 group-hover:text-book-harbor" />
                  </a>
                ))}
              </div>
            </StorybookCard>

            <StorybookCard className="p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-charcoal flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-book-clay" />
                <span>Board Unit Weightages</span>
              </h3>
              <div className="space-y-2">
                {searchData.curriculumUnits?.map((unit: any) => (
                  <div key={unit.unitNumber} className="storybook-sheet p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-charcoal">{unit.title}</span>
                      <span className="rounded bg-pebble px-1.5 py-0.5 text-[10px] font-bold text-charcoal">
                        {unit.weightageMarks}M
                      </span>
                    </div>
                    <div className="text-[11px] text-charcoal-muted">
                      {unit.chapters?.length} Verified Chapters
                    </div>
                  </div>
                ))}
              </div>
            </StorybookCard>
          </div>

          {/* Right 2 Columns: Synthesized Master Study Note */}
          <div className="lg:col-span-2 space-y-4">
            <StorybookCard className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-pewter pb-4">
                <div>
                  <span className="rounded bg-book-harbor px-2 py-0.5 text-[10px] font-bold text-white">
                    Grounded Web Note
                  </span>
                  <h2 className="text-base font-extrabold text-charcoal mt-1">
                    {searchData.synthesizedStudyNote?.title}
                  </h2>
                </div>

                <button
                  onClick={() => {
                    if (searchData.synthesizedStudyNote) {
                      addNote({
                        title: searchData.synthesizedStudyNote.title,
                        contentMarkdown: searchData.synthesizedStudyNote.contentMarkdown,
                        tags: ['Live Web Search', boardCategory, activeSubject],
                        state: selectedState,
                        boardCategory,
                        classGrade,
                        subject: activeSubject,
                        chapter: 'Verified Live Chapter',
                        sourceUrl: searchData.officialSources?.[0]?.url,
                      });
                      setSaveSuccess('Saved web search note to your Vault Locker!');
                    }
                  }}
                  className="tactile-btn bg-book-sage px-3.5 py-2 text-xs text-white gap-1.5 shrink-0"
                >
                  <BookmarkPlus className="h-4 w-4" />
                  <span>Save Note to Vault</span>
                </button>
              </div>

              <div className="storybook-sheet p-5 font-sans text-xs text-charcoal leading-relaxed whitespace-pre-wrap">
                {searchData.synthesizedStudyNote?.contentMarkdown}
              </div>
            </StorybookCard>
          </div>
        </div>
      )}
    </div>
  );
};

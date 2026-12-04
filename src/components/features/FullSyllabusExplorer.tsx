'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { useSyllabusMemoryStore } from '@/store/useSyllabusMemoryStore';
import {
  StudentSyllabusProfile,
  SyllabusSubjectNode,
  SyllabusChapterNode,
  SyllabusTopicNode,
  SyllabusSubtopicNode,
} from '@/types/syllabusMemory.types';
import {
  BookOpen,
  Search,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  RotateCw,
  Sparkles,
  ExternalLink,
  Award,
  Layers,
  FileText,
  HelpCircle,
  Filter,
  Check,
  GraduationCap,
  SlidersHorizontal,
  X,
  Volume2,
} from 'lucide-react';
import {
  ALL_INDIAN_STATES_AND_UTS,
  BoardCategory,
  IntermediateGroup,
  getAvailableLevels,
  getStreamOptions,
  isPost10thLevel,
} from '@/config/indianEducationStructure';

export const FullSyllabusExplorer: React.FC = () => {
  const {
    user,
    selectedState,
    setSelectedState,
    boardCategory,
    setBoardCategory,
    classGrade,
    setClassGrade,
    intermediateGroup,
    setIntermediateGroup,
    preferredLanguage,
    academicYear,
    setActiveSubject,
  } = useStudyStore();

  const { setActiveFeature, setRobotEmotion, setRobotSpeech } = useSpatialStore();

  const {
    fullSyllabus,
    hydrationState,
    memorySizeBytes,
    lastHydratedAt,
    completedNodeIds,
    hydrateFullSyllabusInBrowser,
    toggleNodeCompletion,
    searchSyllabus,
  } = useSyllabusMemoryStore();

  // Selected Subject Filter: 'ALL' | subjectId
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('ALL');

  // Accordion Expand/Collapse State
  const [expandedSubjectIds, setExpandedSubjectIds] = useState<Record<string, boolean>>({});
  const [expandedChapterIds, setExpandedChapterIds] = useState<Record<string, boolean>>({});
  const [expandedTopicIds, setExpandedTopicIds] = useState<Record<string, boolean>>({});

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'COMPLETED' | 'REMAINING' | 'HIGH_MARKS'>('ALL');

  // Change Profile Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalState, setModalState] = useState(selectedState);
  const [modalBoard, setModalBoard] = useState(boardCategory);
  const [modalGrade, setModalGrade] = useState(classGrade);
  const [modalStream, setModalStream] = useState<IntermediateGroup>(intermediateGroup || 'MPC');

  // Profile resolution
  const profile: StudentSyllabusProfile = useMemo(
    () => ({
      userId: user?.id || 'student-guest',
      stateName: selectedState,
      boardCode: boardCategory,
      classLevel: classGrade,
      streamCode: intermediateGroup || (classGrade.includes('11') || classGrade.includes('12') || classGrade.includes('Inter') ? 'MPC' : 'General'),
      medium: preferredLanguage || 'English',
      academicYear: academicYear || '2026-2027',
    }),
    [user?.id, selectedState, boardCategory, classGrade, intermediateGroup, preferredLanguage, academicYear]
  );

  // Auto-hydrate on boot or when profile changes
  useEffect(() => {
    hydrateFullSyllabusInBrowser(profile);
  }, [profile, hydrateFullSyllabusInBrowser]);

  // Expand All / Collapse All Handler
  const handleExpandAll = () => {
    if (!fullSyllabus) return;
    const allSubs: Record<string, boolean> = {};
    const allChaps: Record<string, boolean> = {};
    const allTopics: Record<string, boolean> = {};

    for (const sub of fullSyllabus.subjects) {
      allSubs[sub.id] = true;
      for (const ch of sub.chapters) {
        allChaps[ch.id] = true;
        for (const t of ch.topics) {
          allTopics[t.id] = true;
        }
      }
    }

    setExpandedSubjectIds(allSubs);
    setExpandedChapterIds(allChaps);
    setExpandedTopicIds(allTopics);
  };

  const handleCollapseAll = () => {
    setExpandedSubjectIds({});
    setExpandedChapterIds({});
    setExpandedTopicIds({});
  };

  // Toggle individual items
  const toggleSubject = (id: string) => {
    setExpandedSubjectIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const toggleChapter = (id: string) => {
    setExpandedChapterIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const toggleTopic = (id: string) => {
    setExpandedTopicIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Filtered Subjects List
  const displayedSubjects = useMemo(() => {
    if (!fullSyllabus) return [];
    if (selectedSubjectId === 'ALL') {
      return fullSyllabus.subjects;
    }
    return fullSyllabus.subjects.filter((s) => s.id === selectedSubjectId);
  }, [fullSyllabus, selectedSubjectId]);

  // Overall Completion Stats
  const stats = useMemo(() => {
    if (!fullSyllabus) return { completed: 0, total: 0, percent: 0 };
    let total = 0;
    let completed = 0;

    for (const sub of fullSyllabus.subjects) {
      for (const ch of sub.chapters) {
        for (const t of ch.topics) {
          for (const st of t.subtopics) {
            total++;
            if (completedNodeIds[st.id]) {
              completed++;
            }
          }
        }
      }
    }

    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percent };
  }, [fullSyllabus, completedNodeIds]);

  // Quick Action: Ask Robot Tutor
  const handleAskRobot = (topicTitle: string, subjectName: string) => {
    setActiveSubject(subjectName);
    setRobotEmotion('thinking');
    setRobotSpeech(`Analyzing "${topicTitle}" from ${subjectName} using board marking criteria!`);
    setActiveFeature('voice');
  };

  // Quick Action: Take Quiz on Topic
  const handlePracticeQuiz = (topicTitle: string, subjectName: string) => {
    setActiveSubject(subjectName);
    setRobotEmotion('curious');
    setRobotSpeech(`Launching dedicated PYQ practice questions for ${topicTitle}!`);
    setActiveFeature('exams');
  };

  // Modal Save Changes
  const handleSaveModalProfile = () => {
    setSelectedState(modalState);
    setBoardCategory(modalBoard);
    setClassGrade(modalGrade);
    setIntermediateGroup(modalStream as any);
    setIsModalOpen(false);
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto space-y-4 pb-12 select-none">
      {/* =========================================================================
          1. HEADER VERIFICATION BAR (PROOF OF LOGIN BINDING & MEMORY HYDRATION)
          ========================================================================= */}
      <div
        className="rounded-[20px] p-4 sm:p-5 border-2 border-[#1E2229] transition-all"
        style={{
          backgroundColor: '#FFFFFF',
          boxShadow: '0 4px 0 #1E2229',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: Active Curriculum Badge */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black tracking-wide bg-[#3D6B88] text-white border border-[#1E2229]">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Complete Official Web Syllabus</span>
              </span>

              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAE8E1] text-[#1E2229] border border-[#DDD9CE]">
                {selectedState}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAE8E1] text-[#1E2229] border border-[#DDD9CE]">
                {boardCategory === 'STATE_BOARD' ? 'State Board' : boardCategory}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAE8E1] text-[#1E2229] border border-[#DDD9CE]">
                {classGrade}
              </span>
              {intermediateGroup && intermediateGroup !== 'GENERAL' && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                  {intermediateGroup} Stream
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-[#1E2229] tracking-tight">
              Interactive 100% Curriculum Explorer & Topic Tracker
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              Every subject, unit, chapter, topic, and subtopic loaded into active browser memory with zero truncation.
            </p>
          </div>

          {/* Right: RAM Stats & Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Live RAM Metrics Pill */}
            <div className="px-3 py-1.5 rounded-xl bg-[#F6F5F0] border-1.5 border-[#1E2229] text-[11px] font-bold text-[#1E2229] flex items-center gap-2">
              <div
                className={`w-2.5 h-2.5 rounded-full ${
                  hydrationState === 'ready'
                    ? 'bg-emerald-500 animate-pulse'
                    : hydrationState === 'fetching_web'
                    ? 'bg-amber-500 animate-spin'
                    : 'bg-slate-400'
                }`}
              />
              <span>
                {hydrationState === 'ready' && fullSyllabus
                  ? `RAM: ${fullSyllabus.stats.totalSubjects} Subjects • ${fullSyllabus.stats.totalChapters} Ch • ${fullSyllabus.stats.totalTopics} Topics • ${fullSyllabus.stats.totalSubtopics} Subtopics`
                  : hydrationState === 'fetching_web'
                  ? 'Ingesting Full Syllabus from Web...'
                  : 'Preparing Browser RAM...'}
              </span>
              <span className="opacity-40">•</span>
              <span className="text-blue-700 font-black">
                {Math.round(memorySizeBytes / 1024)} KB
              </span>
            </div>

            {/* Sync from Web Button */}
            <button
              onClick={() => hydrateFullSyllabusInBrowser(profile, true)}
              disabled={hydrationState === 'fetching_web'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#EAE8E1] hover:bg-[#DDD9CE] text-[#1E2229] border-1.5 border-[#1E2229] shadow-[2px_2px_0_#1E2229] active:translate-y-0.5 transition-all cursor-pointer"
              title="Re-verify against official state board syllabus sitemaps"
            >
              <RotateCw
                className={`w-3.5 h-3.5 ${
                  hydrationState === 'fetching_web' ? 'animate-spin' : ''
                }`}
              />
              <span>Sync Web</span>
            </button>

            {/* Change Profile Quick Switch */}
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-[#1E2229] border-1.5 border-[#1E2229] shadow-[2px_2px_0_#1E2229] active:translate-y-0.5 transition-all cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-700" />
              <span>Change Board / Class</span>
            </button>
          </div>
        </div>

        {/* Global Progress Bar */}
        <div className="mt-4 pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-[#1E2229]">
              Overall Syllabus Completion:
            </span>
            <span className="text-xs font-extrabold text-blue-700">
              {stats.completed} of {stats.total} subtopics ({stats.percent}%)
            </span>
          </div>

          <div className="w-full sm:w-64 h-2.5 rounded-full bg-slate-200 border border-slate-300 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${stats.percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. VIEW CONTROLS (MASTER TAB, EXPAND ALL, FAST IN-MEMORY SEARCH)
          ========================================================================= */}
      <div
        className="rounded-[20px] p-4 border-2 border-[#1E2229]"
        style={{
          backgroundColor: '#FFFFFF',
          boxShadow: '0 4px 0 #1E2229',
        }}
      >
        {/* Subject Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setSelectedSubjectId('ALL')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all border-1.5 cursor-pointer ${
              selectedSubjectId === 'ALL'
                ? 'bg-[#1E2229] text-white border-[#1E2229] shadow-[2px_2px_0_#1E2229]'
                : 'bg-[#F6F5F0] text-[#1E2229] border-[#DDD9CE] hover:bg-[#EAE8E1]'
            }`}
          >
            All Subjects (Entire Syllabus)
          </button>

          {fullSyllabus?.subjects.map((sub) => (
            <button
              key={sub.id}
              onClick={() => setSelectedSubjectId(sub.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border-1.5 cursor-pointer flex items-center gap-1.5 ${
                selectedSubjectId === sub.id
                  ? 'bg-blue-600 text-white border-[#1E2229] shadow-[2px_2px_0_#1E2229]'
                  : 'bg-[#F6F5F0] text-[#1E2229] border-[#DDD9CE] hover:bg-[#EAE8E1]'
              }`}
            >
              <span>{sub.subjectName}</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/30 text-current font-extrabold">
                {sub.chapters.length} Ch
              </span>
            </button>
          ))}
        </div>

        {/* Search, Filter & Expand All Toolbar */}
        <div className="mt-3 pt-3 border-t border-slate-200 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Instant RAM Search Input */}
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Instant search formulas, subtopics, derivations, or laws (< 5ms)..."
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs font-bold bg-[#F6F5F0] border-1.5 border-[#1E2229] text-[#1E2229] placeholder:text-slate-400 focus:outline-none focus:bg-white transition-all shadow-inner"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Expand / Collapse All Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleExpandAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-[#EAE8E1] hover:bg-[#DDD9CE] text-[#1E2229] border-1.5 border-[#1E2229] shadow-[2px_2px_0_#1E2229] active:translate-y-0.5 transition-all cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Expand Entire Syllabus</span>
            </button>

            <button
              onClick={handleCollapseAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-[#1E2229] border-1.5 border-[#1E2229] shadow-[2px_2px_0_#1E2229] active:translate-y-0.5 transition-all cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5 text-slate-600" />
              <span>Collapse All</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. HIERARCHICAL SYLLABUS TREE (SUBJECTS -> CHAPTERS -> TOPICS -> SUBTOPICS)
          ========================================================================= */}
      <div className="space-y-5">
        {displayedSubjects.map((subject) => {
          const isSubjectExpanded = expandedSubjectIds[subject.id] ?? true;

          // Compute Subject Completion
          let subTotal = 0;
          let subDone = 0;
          for (const ch of subject.chapters) {
            for (const t of ch.topics) {
              for (const st of t.subtopics) {
                subTotal++;
                if (completedNodeIds[st.id]) subDone++;
              }
            }
          }
          const subPercent = subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0;

          return (
            <div
              key={subject.id}
              className="rounded-[22px] border-2 border-[#1E2229] overflow-hidden transition-all"
              style={{
                backgroundColor: '#FFFFFF',
                boxShadow: '0 5px 0 #1E2229',
              }}
            >
              {/* Subject Header Card */}
              <div
                onClick={() => toggleSubject(subject.id)}
                className="p-4 sm:p-5 bg-[#F6F5F0] border-b-2 border-[#1E2229] flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-[#EAE8E1] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#3D6B88] border-1.5 border-[#1E2229] flex items-center justify-center text-white font-black text-sm shadow-[2px_2px_0_#1E2229]">
                    {subject.subjectName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-black text-[#1E2229]">
                        {subject.subjectName}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-white border border-[#1E2229]">
                        {subject.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 font-semibold">
                      {subject.chapters.length} Chapters • {subject.totalTopics} Topics • {subject.totalMarks} Marks Exam Weightage
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-xs font-black text-emerald-700">
                      {subPercent}% Done
                    </span>
                    <div className="w-28 h-2 rounded-full bg-slate-300 overflow-hidden mt-1">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${subPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="p-1 rounded-lg bg-white border border-[#1E2229]">
                    {isSubjectExpanded ? (
                      <ChevronDown className="w-4 h-4 text-[#1E2229]" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#1E2229]" />
                    )}
                  </div>
                </div>
              </div>

              {/* Subject Body: Chapter Accordions */}
              {isSubjectExpanded && (
                <div className="p-4 sm:p-6 space-y-4">
                  {subject.chapters.map((chapter) => {
                    const isChapterExpanded = expandedChapterIds[chapter.id] ?? false;

                    // Filter topics if search query is active
                    const matchingTopics = chapter.topics.filter((t) => {
                      if (!searchQuery.trim()) return true;
                      const q = searchQuery.toLowerCase();
                      return (
                        t.title.toLowerCase().includes(q) ||
                        t.summary.toLowerCase().includes(q) ||
                        t.subtopics.some(
                          (st) =>
                            st.title.toLowerCase().includes(q) ||
                            st.detailedPoints.some((p) => p.toLowerCase().includes(q)) ||
                            st.keyFormulasOrConcepts.some((f) => f.toLowerCase().includes(q))
                        )
                      );
                    });

                    if (searchQuery.trim() && matchingTopics.length === 0) {
                      return null;
                    }

                    return (
                      <div
                        key={chapter.id}
                        className="rounded-2xl border-1.5 border-[#1E2229] overflow-hidden bg-white shadow-sm"
                      >
                        {/* Chapter Banner */}
                        <div
                          onClick={() => toggleChapter(chapter.id)}
                          className="p-3.5 sm:p-4 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer hover:bg-slate-100 transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-lg bg-[#EAE8E1] border border-[#1E2229] flex items-center justify-center text-xs font-black text-[#1E2229]">
                              {chapter.chapterNumber}
                            </span>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-sm font-black text-[#1E2229]">
                                  {chapter.title}
                                </h3>
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                                  {chapter.marksWeightage} Marks
                                </span>
                                <span className="text-[10px] font-bold text-slate-500">
                                  {chapter.estimatedHours} Hours
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 font-medium">
                                {chapter.unitTitle}
                              </p>
                            </div>
                          </div>

                          {/* Chapter Quick Actions */}
                          <div className="flex items-center gap-2">
                            {chapter.officialTextbookUrl && (
                              <a
                                href={`/api/textbooks/download?title=${encodeURIComponent(chapter.title)}&url=${encodeURIComponent(chapter.officialTextbookUrl)}&disposition=inline`}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 flex items-center gap-1"
                                title="View verified official textbook PDF"
                              >
                                <FileText className="w-3 h-3 text-red-600" />
                                <span>PDF</span>
                              </a>
                            )}

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAskRobot(chapter.title, subject.subjectName);
                              }}
                              className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 flex items-center gap-1 cursor-pointer"
                            >
                              <Sparkles className="w-3 h-3 text-blue-600" />
                              <span>Ask Tutor</span>
                            </button>

                            <div className="p-1 rounded-md text-slate-600">
                              {isChapterExpanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Chapter Body: Topics & Subtopics */}
                        {(isChapterExpanded || searchQuery.trim().length > 0) && (
                          <div className="p-3 sm:p-4 space-y-3 bg-white">
                            {/* Learning Objectives Pill */}
                            {chapter.learningObjectives.length > 0 && (
                              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                <span className="font-black text-slate-700 block mb-1">
                                  Core Learning Objectives:
                                </span>
                                <ul className="list-disc list-inside space-y-0.5 text-slate-600 text-[11px]">
                                  {chapter.learningObjectives.map((obj, i) => (
                                    <li key={i}>{obj}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* Topics List */}
                            {matchingTopics.map((topic) => {
                              const isTopicExpanded = expandedTopicIds[topic.id] ?? true;

                              return (
                                <div
                                  key={topic.id}
                                  className="rounded-xl border border-slate-200 p-3 bg-[#FCFCFA] space-y-2.5"
                                >
                                  {/* Topic Header */}
                                  <div
                                    onClick={() => toggleTopic(topic.id)}
                                    className="flex items-center justify-between cursor-pointer"
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-black bg-slate-200 text-slate-800">
                                        {topic.code}
                                      </span>
                                      <h4 className="text-xs font-black text-[#1E2229]">
                                        {topic.title}
                                      </h4>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                      {topic.questionBankTags.map((tag) => (
                                        <span
                                          key={tag}
                                          className="px-1.5 py-0.5 rounded text-[9.5px] font-black bg-blue-100 text-blue-800"
                                        >
                                          {tag}
                                        </span>
                                      ))}

                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handlePracticeQuiz(topic.title, subject.subjectName);
                                        }}
                                        className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 ml-1 cursor-pointer"
                                      >
                                        Quiz
                                      </button>
                                    </div>
                                  </div>

                                  <p className="text-[11px] text-slate-600 font-medium">
                                    {topic.summary}
                                  </p>

                                  {/* Subtopics Checklist & Formula Pills */}
                                  {isTopicExpanded && (
                                    <div className="space-y-2 pl-2 pt-1 border-l-2 border-slate-200">
                                      {topic.subtopics.map((subtopic) => {
                                        const isCompleted = !!completedNodeIds[subtopic.id];

                                        return (
                                          <div
                                            key={subtopic.id}
                                            className={`rounded-lg p-2.5 text-xs transition-colors border ${
                                              isCompleted
                                                ? 'bg-emerald-50/70 border-emerald-200'
                                                : 'bg-white border-slate-200'
                                            }`}
                                          >
                                            <div className="flex items-start gap-2 justify-between">
                                              <div className="flex items-start gap-2 flex-1">
                                                <button
                                                  onClick={() => toggleNodeCompletion(subtopic.id)}
                                                  className="mt-0.5 text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                                  title="Mark Subtopic Complete"
                                                >
                                                  {isCompleted ? (
                                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 fill-emerald-100" />
                                                  ) : (
                                                    <Circle className="w-4 h-4 text-slate-400" />
                                                  )}
                                                </button>

                                                <div className="space-y-1">
                                                  <div className="flex items-center gap-1.5">
                                                    <span className="font-mono text-[10px] font-bold text-slate-500">
                                                      {subtopic.code}
                                                    </span>
                                                    <span
                                                      className={`font-black ${
                                                        isCompleted
                                                          ? 'text-emerald-900 line-through opacity-70'
                                                          : 'text-[#1E2229]'
                                                      }`}
                                                    >
                                                      {subtopic.title}
                                                    </span>
                                                  </div>

                                                  {/* Detailed Points (Zero Truncation) */}
                                                  <ul className="list-disc list-inside text-[11px] text-slate-600 space-y-0.5">
                                                    {subtopic.detailedPoints.map((pt, pIdx) => (
                                                      <li key={pIdx}>{pt}</li>
                                                    ))}
                                                  </ul>

                                                  {/* Key Formulas or Concept Pills */}
                                                  {subtopic.keyFormulasOrConcepts.length > 0 && (
                                                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                                      {subtopic.keyFormulasOrConcepts.map((form, fIdx) => (
                                                        <span
                                                          key={fIdx}
                                                          className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-[#EAE8E1] text-[#1E2229] border border-[#DDD9CE]"
                                                        >
                                                          {form}
                                                        </span>
                                                      ))}
                                                    </div>
                                                  )}
                                                </div>
                                              </div>

                                              {/* Row Action: Ask Tutor */}
                                              <button
                                                onClick={() => handleAskRobot(subtopic.title, subject.subjectName)}
                                                className="p-1 rounded text-slate-400 hover:text-blue-600 transition-colors"
                                                title={`Explain ${subtopic.title} aloud`}
                                              >
                                                <Volume2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* =========================================================================
          4. CHANGE CLASS / BOARD QUICK-SWITCH MODAL
          ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1E2229]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className="w-full max-w-lg rounded-3xl p-6 border-2 border-[#1E2229] animate-in zoom-in-95 duration-150"
            style={{
              backgroundColor: '#FFFFFF',
              boxShadow: '0 8px 0 #1E2229',
            }}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-black text-[#1E2229]">
                  Change Curriculum & Grade
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 py-4 text-xs font-bold text-[#1E2229]">
              {/* State Selector */}
              <div>
                <label className="block mb-1 text-slate-600">State / Union Territory</label>
                <select
                  value={modalState}
                  onChange={(e) => setModalState(e.target.value)}
                  className="w-full p-2.5 rounded-xl border-1.5 border-[#1E2229] bg-[#F6F5F0] text-xs font-bold"
                >
                  {ALL_INDIAN_STATES_AND_UTS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Board Selector */}
              <div>
                <label className="block mb-1 text-slate-600">Education Board</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['STATE_BOARD', 'CBSE', 'ICSE'] as BoardCategory[]).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setModalBoard(b)}
                      className={`p-2 rounded-xl border-1.5 text-xs font-black transition-all ${
                        modalBoard === b
                          ? 'bg-[#1E2229] text-white border-[#1E2229]'
                          : 'bg-[#F6F5F0] text-[#1E2229] border-[#DDD9CE]'
                      }`}
                    >
                      {b === 'STATE_BOARD' ? 'State Board' : b}
                    </button>
                  ))}
                </div>
              </div>

              {/* Class Selector */}
              <div>
                <label className="block mb-1 text-slate-600">Class / Grade Level</label>
                <select
                  value={modalGrade}
                  onChange={(e) => setModalGrade(e.target.value)}
                  className="w-full p-2.5 rounded-xl border-1.5 border-[#1E2229] bg-[#F6F5F0] text-xs font-bold"
                >
                  {getAvailableLevels(modalState, modalBoard).map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              {/* Stream Selector (If Post-10) */}
              {isPost10thLevel(modalGrade) && (
                <div>
                  <label className="block mb-1 text-slate-600">Academic Stream / Group</label>
                  <select
                    value={modalStream}
                    onChange={(e) => setModalStream(e.target.value as IntermediateGroup)}
                    className="w-full p-2.5 rounded-xl border-1.5 border-[#1E2229] bg-[#F6F5F0] text-xs font-bold"
                  >
                    {getStreamOptions(modalState, modalBoard, modalGrade).map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.title} ({opt.subjects.join(', ')})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#EAE8E1] text-[#1E2229] border-1.5 border-[#1E2229]"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveModalProfile}
                className="px-4 py-2 rounded-xl text-xs font-black bg-blue-600 text-white border-1.5 border-[#1E2229] shadow-[2px_2px_0_#1E2229] active:translate-y-0.5 cursor-pointer"
              >
                Apply & Ingest Curriculum
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

'use client';

import React, { Component, ReactNode, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSpatialStore, FeatureKey } from '@/store/useSpatialStore';
import { useStudyStore, getSubjectsForClass } from '@/store/useStudyStore';
import { useSyllabusMemoryStore } from '@/store/useSyllabusMemoryStore';
import { BooksHubScene } from '@/components/canvas3d/BooksHubScene';
import { SyllabusFeature } from '@/components/features/SyllabusFeature';
import { VaultFeature } from '@/components/features/VaultFeature';
import { TextbooksFeature } from '@/components/features/TextbooksFeature';
import { RoadmapFeature } from '@/components/features/RoadmapFeature';
import { ExamsFeature } from '@/components/features/ExamsFeature';
import { VoiceTutorFeature } from '@/components/features/VoiceTutorFeature';
import { LiveClassWorkspace } from '@/components/features/LiveClassWorkspace';
import { WeeklyScheduleAndHistory } from '@/components/features/WeeklyScheduleAndHistory';
import { BeginnerToMasterPath } from '@/components/features/BeginnerToMasterPath';
import { PerformanceTrackerDashboard } from '@/components/features/PerformanceTrackerDashboard';
import { PdfVaultFeature } from '@/components/features/PdfVaultFeature';
import {
  ALL_INDIAN_STATES_AND_UTS,
  BoardCategory,
  IntermediateGroup,
  getAvailableLevels,
  getStreamOptions,
  isPost10thLevel,
} from '@/config/indianEducationStructure';
import {
  BookOpen,
  Calendar,
  Layers,
  Archive,
  Flame,
  Globe,
  LogIn,
  LogOut,
  X,
  ChevronRight,
  Sparkles,
  User,
  GraduationCap,
  FolderDown,
} from 'lucide-react';

// Layer 0 WebGL Error Boundary with Tactile 2D Fallback
interface ErrorBoundaryProps {
  children: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.warn('[WebGL Fallback] 3D Canvas initialization caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center select-none bg-canvas">
          <div className="max-w-md p-6 bg-white border-2 border-charcoal rounded-2xl shadow-tactile space-y-4">
            <div className="w-12 h-12 rounded-xl bg-amber-100 border-1.5 border-charcoal flex items-center justify-center mx-auto text-amber-800 font-bold">
              3D
            </div>
            <h3 className="text-lg font-bold text-ink-primary">Tactile 2D Study Room Active</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Hardware WebGL acceleration is paused. All interactive study modules, quizzes, and textbooks remain fully functional in editorial mode.
            </p>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="px-4 py-2 text-xs font-bold bg-terracotta text-white rounded-lg border-1.5 border-charcoal shadow-tactile active:translate-y-0.5"
            >
              Retry 3D Stage
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const AppShell: React.FC = () => {
  const { activeFeature, setActiveFeature, resetToHub } = useSpatialStore();
  const {
    user,
    setUser,
    selectedState,
    setSelectedState,
    boardCategory,
    setBoardCategory,
    classGrade,
    setClassGrade,
    intermediateGroup,
    setIntermediateGroup,
    activeSubject,
    setActiveSubject,
  } = useStudyStore();

  const [activeDrawer, setActiveDrawer] = useState<'scheduler' | 'path' | 'tracker' | 'pdf_vault' | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);

  const availableLevels = getAvailableLevels(selectedState, boardCategory);
  const streamOptions = getStreamOptions(selectedState, boardCategory, classGrade);
  const isPost10 = isPost10thLevel(classGrade);
  const availableSubjects = getSubjectsForClass(classGrade, intermediateGroup);

  const cleanGrade = classGrade.replace(/Class\s*/i, '');
  const cleanBoard = boardCategory === 'STATE_BOARD' ? 'State' : boardCategory;

  const handleLogout = () => {
    setUser({ id: '', name: '', email: '', isAuthenticated: false });
    useSpatialStore.getState().setRobotEmotion('idle');
    useSpatialStore.getState().setRobotSpeech('Logged out cleanly. You can log in anytime.');
  };

  // Auto-hydrate complete syllabus into browser memory whenever academic context changes
  useEffect(() => {
    useSyllabusMemoryStore.getState().hydrateFullSyllabusInBrowser({
      userId: user?.id || 'student-guest',
      stateName: selectedState,
      boardCode: boardCategory,
      classLevel: classGrade,
      streamCode: intermediateGroup || (isPost10 ? 'MPC' : 'General'),
      medium: selectedLanguage,
      academicYear: '2026-2027',
    });
  }, [user?.id, selectedState, boardCategory, classGrade, intermediateGroup, selectedLanguage, isPost10]);

  return (
    <div className="relative h-[100dvh] w-[100vw] overflow-hidden bg-canvas text-ink-primary font-sans select-none flex flex-col justify-between">
      {/* =========================================================================
          LAYER 0 (z-0): Interactive 3D WebGL Canvas Stage & Books Hub
          ========================================================================= */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <WebGLErrorBoundary>
          <div className="h-full w-full pt-20 pb-24 overflow-y-auto">
            <BooksHubScene />
          </div>
        </WebGLErrorBoundary>
      </div>

      {/* =========================================================================
          LAYER 10 (z-10): Top Navigation HUD Bar & Bottom Quick Dock
          ========================================================================= */}
      {/* 10A. Top Centered Navigation HUD */}
      <header className="relative z-10 w-full pt-3 px-4 pointer-events-none">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 pointer-events-auto bg-white/95 backdrop-blur-sm border-1.5 border-charcoal rounded-2xl px-4 py-2.5 shadow-tactile">
          {/* Left Brand & Hub Reset */}
          <div className="flex items-center gap-3">
            <button
              onClick={resetToHub}
              className="flex items-center gap-2 group text-left focus:outline-none"
              title="Return to 3D Study Hub"
            >
              <div className="w-8 h-8 rounded-xl bg-terracotta border-1.5 border-charcoal flex items-center justify-center text-white shadow-tactile-sm group-hover:scale-105 transition-transform">
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="hidden sm:block">
                <span className="text-xs font-black tracking-tight text-ink-primary block leading-none">
                  SmartEdu 3D
                </span>
                <span className="text-[10px] font-bold text-ink-secondary tracking-wide">
                  Study Buddy Studio
                </span>
              </div>
            </button>
          </div>

          {/* Center Academic Profile Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* State & Board Pill */}
            <div className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-card border-1.5 border-subtle text-[11px] font-bold text-ink-primary">
              <span className="truncate max-w-[90px]">{selectedState}</span>
              <span className="opacity-40">•</span>
              <span className="text-terracotta">{cleanBoard}</span>
            </div>

            {/* Class / Stream Selector */}
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-card border-1.5 border-subtle text-[11px] font-bold text-ink-primary">
              <GraduationCap className="w-3.5 h-3.5 text-sage" />
              <span>{classGrade}</span>
              {isPost10 && intermediateGroup !== 'GENERAL' && (
                <>
                  <span className="opacity-40">•</span>
                  <span className="text-terracotta">{intermediateGroup}</span>
                </>
              )}
            </div>

            {/* Streak Counter Pill */}
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border-1.5 border-amber-300 text-[11px] font-bold text-amber-900">
              <Flame className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
              <span>3d Streak</span>
            </div>
          </div>

          {/* Right Language & Authentication */}
          <div className="flex items-center gap-2">
            {/* Language Switcher */}
            <div className="relative">
              <button
                onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-card border-1.5 border-subtle text-[11px] font-bold text-ink-primary hover:bg-white transition-colors"
                title="Switch Language"
              >
                <Globe className="w-3.5 h-3.5 text-ink-secondary" />
                <span className="hidden sm:inline">{selectedLanguage}</span>
              </button>

              {isLangMenuOpen && (
                <div className="absolute right-0 mt-2 w-36 bg-white border-1.5 border-charcoal rounded-xl shadow-tactile p-1 z-50 text-[11px] font-bold text-ink-primary space-y-0.5">
                  {['English', 'Telugu', 'Hindi', 'Tamil', 'Kannada', 'Malayalam'].map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        setSelectedLanguage(lang);
                        setIsLangMenuOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors ${
                        selectedLanguage === lang ? 'bg-terracotta text-white' : 'hover:bg-card'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Direct Live Class Link */}
            <Link
              href="/live-class"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#C9644A] text-white border-1.5 border-charcoal text-[11px] font-bold shadow-tactile-sm hover:scale-105 active:scale-95 transition-all"
              title="Open Today's Live Class Workspace"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Live Class</span>
            </Link>

            {/* Direct Full Syllabus Link */}
            <Link
              href="/syllabus"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#3D6B88] text-white border-1.5 border-charcoal text-[11px] font-bold shadow-tactile-sm hover:scale-105 active:scale-95 transition-all"
              title="Open Complete Web Syllabus Explorer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Full Syllabus</span>
            </Link>

            {/* Direct My PDF Vault Link */}
            <button
              onClick={() => {
                setActiveFeature(null);
                setActiveDrawer(activeDrawer === 'pdf_vault' ? null : 'pdf_vault');
              }}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2F4858] text-white border-1.5 border-charcoal text-[11px] font-bold shadow-tactile-sm hover:scale-105 active:scale-95 transition-all"
              title="Open Permanent Student PDF Vault"
            >
              <FolderDown className="w-3.5 h-3.5 text-emerald-400" />
              <span>My PDF Vault</span>
            </button>

            {/* Direct Performance Tracker Link */}
            <button
              onClick={() => {
                setActiveFeature(null);
                setActiveDrawer(activeDrawer === 'tracker' ? null : 'tracker');
              }}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-700 text-white border-1.5 border-charcoal text-[11px] font-bold shadow-tactile-sm hover:scale-105 active:scale-95 transition-all"
              title="Open Personalized Performance Tracker"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Performance Tracker</span>
            </button>

            {/* Auth Button */}
            {user?.isAuthenticated ? (
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-card border-1.5 border-subtle text-[11px] font-bold text-ink-primary hover:bg-red-50 hover:text-red-700 transition-colors"
                title="Log Out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-terracotta text-white border-1.5 border-charcoal text-[11px] font-bold shadow-tactile-sm active:translate-y-0.5 transition-transform"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* 10B. Bottom Centered Quick Dock Navigation */}
      <footer className="relative z-10 w-full pb-3 px-4 pointer-events-none">
        <div className="max-w-xl mx-auto flex items-center justify-around gap-2 pointer-events-auto bg-white/95 backdrop-blur-sm border-1.5 border-charcoal rounded-2xl px-3 py-2 shadow-tactile">
          {/* Dock Pill 1: Today's Study Hub */}
          <button
            onClick={() => {
              setActiveDrawer(null);
              resetToHub();
            }}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all ${
              !activeFeature && !activeDrawer
                ? 'bg-terracotta text-white shadow-tactile-sm'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-card'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Study Hub</span>
          </button>

          {/* Dock Pill 2: 7-Day Scheduler */}
          <button
            onClick={() => setActiveDrawer(activeDrawer === 'scheduler' ? null : 'scheduler')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all ${
              activeDrawer === 'scheduler'
                ? 'bg-amber-600 text-white shadow-tactile-sm'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-card'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>7-Day Plan</span>
          </button>

          {/* Dock Pill 3: 5-Level Mastery Path */}
          <button
            onClick={() => setActiveDrawer(activeDrawer === 'path' ? null : 'path')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all ${
              activeDrawer === 'path'
                ? 'bg-sage text-white shadow-tactile-sm'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-card'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Mastery Path</span>
          </button>

          {/* Dock Pill 4: Resource Vault */}
          <button
            onClick={() => {
              setActiveDrawer(null);
              setActiveFeature(activeFeature === 'vault' ? null : 'vault');
            }}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all ${
              activeFeature === 'vault'
                ? 'bg-sage text-white shadow-tactile-sm'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-card'
            }`}
          >
            <Archive className="w-4 h-4" />
            <span>Vault</span>
          </button>

          {/* Dock Pill 5: Full Syllabus Explorer */}
          <button
            onClick={() => {
              setActiveDrawer(null);
              setActiveFeature(activeFeature === 'syllabus' ? null : 'syllabus');
            }}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all ${
              activeFeature === 'syllabus'
                ? 'bg-[#3D6B88] text-white shadow-tactile-sm'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-card'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Syllabus</span>
          </button>

          {/* Dock Pill 6: Personalized Performance Tracker */}
          <button
            onClick={() => {
              setActiveFeature(null);
              setActiveDrawer(activeDrawer === 'tracker' ? null : 'tracker');
            }}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all ${
              activeDrawer === 'tracker'
                ? 'bg-emerald-700 text-white shadow-tactile-sm'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-card'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Tracker</span>
          </button>

          {/* Dock Pill 7: Permanent PDF Vault */}
          <button
            onClick={() => {
              setActiveFeature(null);
              setActiveDrawer(activeDrawer === 'pdf_vault' ? null : 'pdf_vault');
            }}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all ${
              activeDrawer === 'pdf_vault'
                ? 'bg-[#2F4858] text-white shadow-tactile-sm'
                : 'text-ink-secondary hover:text-ink-primary hover:bg-card'
            }`}
          >
            <FolderDown className="w-4 h-4 text-emerald-400" />
            <span>PDF Vault</span>
          </button>
        </div>
      </footer>

      {/* =========================================================================
          LAYER 30 (z-30): Slide-Over Content Workspaces & Centered Modals
          ========================================================================= */}
      {/* 30A. Active Feature Workspace Modal / Sheet */}
      {activeFeature && activeFeature !== 'vault' && (
        <div className="fixed inset-0 z-30 bg-charcoal/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-6xl max-h-[92dvh] bg-canvas border-2 border-charcoal rounded-3xl shadow-tactile-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header Toolbar */}
            <div className="flex items-center justify-between px-6 py-4 bg-white border-b-1.5 border-charcoal">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-terracotta border border-charcoal" />
                <h2 className="text-sm font-black tracking-tight text-ink-primary uppercase">
                  {activeFeature === 'live_class' && 'Live Class Workspace'}
                  {activeFeature === 'syllabus' && 'Live Syllabus & Web Notes'}
                  {activeFeature === 'textbooks' && 'Official Government Textbook PDFs'}
                  {activeFeature === 'roadmap' && 'AI Study Roadmap & Planner'}
                  {activeFeature === 'exams' && 'Quizzes & PYQ Question Bank'}
                  {activeFeature === 'voice' && 'AI Voice Tutor & Audio Study Pad'}
                </h2>
              </div>
              <button
                onClick={resetToHub}
                className="p-1.5 rounded-xl bg-card border-1.5 border-charcoal text-ink-primary hover:bg-red-50 hover:text-red-700 shadow-tactile-sm transition-colors"
                title="Close and return to Study Hub"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Workspace Interior Container */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              {activeFeature === 'live_class' && <LiveClassWorkspace />}
              {activeFeature === 'syllabus' && <SyllabusFeature />}
              {activeFeature === 'textbooks' && <TextbooksFeature />}
              {activeFeature === 'roadmap' && <RoadmapFeature />}
              {activeFeature === 'exams' && <ExamsFeature />}
              {activeFeature === 'voice' && <VoiceTutorFeature />}
            </div>
          </div>
        </div>
      )}

      {/* 30B. Full Vault Workspace */}
      {activeFeature === 'vault' && (
        <div className="fixed inset-0 z-30 bg-charcoal/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-6xl max-h-[92dvh] bg-canvas border-2 border-charcoal rounded-3xl shadow-tactile-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 bg-white border-b-1.5 border-charcoal">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-sage border border-charcoal" />
                <h2 className="text-sm font-black tracking-tight text-ink-primary uppercase">
                  The Resource Vault (Notes, Photos & Official Govt Textbook PDFs)
                </h2>
              </div>
              <button
                onClick={resetToHub}
                className="p-1.5 rounded-xl bg-card border-1.5 border-charcoal text-ink-primary hover:bg-red-50 hover:text-red-700 shadow-tactile-sm transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <VaultFeature />
            </div>
          </div>
        </div>
      )}

      {/* 30C. 7-Day Weekly Scheduler Slide-Over Drawer */}
      {activeDrawer === 'scheduler' && (
        <div className="fixed inset-0 z-30 bg-charcoal/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="relative w-full max-w-5xl max-h-[90dvh] bg-canvas border-2 border-charcoal rounded-3xl shadow-tactile-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 bg-white border-b-1.5 border-charcoal">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-amber-500 border border-charcoal" />
                <h2 className="text-sm font-black tracking-tight text-ink-primary uppercase">
                  7-Day Weekly Scheduler & Past Sections Archive
                </h2>
              </div>
              <button
                onClick={() => setActiveDrawer(null)}
                className="p-1.5 rounded-xl bg-card border-1.5 border-charcoal text-ink-primary hover:bg-red-50 hover:text-red-700 shadow-tactile-sm transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <WeeklyScheduleAndHistory
                onOpenNotes={(chapter) => {
                  setActiveDrawer(null);
                  setActiveFeature('syllabus');
                }}
                onOpenQuiz={(chapter) => {
                  setActiveDrawer(null);
                  setActiveFeature('exams');
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 30D. 5-Level Mastery Path Slide-Over Drawer */}
      {activeDrawer === 'path' && (
        <div className="fixed inset-0 z-30 bg-charcoal/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="relative w-full max-w-5xl max-h-[90dvh] bg-canvas border-2 border-charcoal rounded-3xl shadow-tactile-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 bg-white border-b-1.5 border-charcoal">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-sage border border-charcoal" />
                <h2 className="text-sm font-black tracking-tight text-ink-primary uppercase">
                  5-Level Beginner-to-Master Syllabus Milestone Path
                </h2>
              </div>
              <button
                onClick={() => setActiveDrawer(null)}
                className="p-1.5 rounded-xl bg-card border-1.5 border-charcoal text-ink-primary hover:bg-red-50 hover:text-red-700 shadow-tactile-sm transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <BeginnerToMasterPath
                subject={activeSubject}
                chapterTitle={`${activeSubject} Chapter 1: Core Fundamentals`}
                onOpenNotes={(chap) => {
                  setActiveDrawer(null);
                  setActiveFeature('syllabus');
                }}
                onRelearn={(chap) => {
                  setActiveDrawer(null);
                  setActiveFeature('exams');
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 30E. Personalized Performance & Topic Mastery Tracker Drawer */}
      {activeDrawer === 'tracker' && (
        <div className="fixed inset-0 z-30 bg-charcoal/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-6xl max-h-[92dvh] bg-canvas border-2 border-charcoal rounded-3xl shadow-tactile-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 bg-white border-b-1.5 border-charcoal">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-emerald-600 border border-charcoal" />
                <h2 className="text-sm font-black tracking-tight text-ink-primary uppercase">
                  Personalized Performance & Topic Mastery Tracker
                </h2>
              </div>
              <button
                onClick={() => setActiveDrawer(null)}
                className="p-1.5 rounded-xl bg-card border-1.5 border-charcoal text-ink-primary hover:bg-red-50 hover:text-red-700 shadow-tactile-sm transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <PerformanceTrackerDashboard
                onPracticeTopic={(topic, subject) => {
                  setActiveDrawer(null);
                  setActiveFeature('exams');
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 30F. Permanent Student PDF Vault Slide-Over Drawer */}
      {activeDrawer === 'pdf_vault' && (
        <div className="fixed inset-0 z-30 bg-charcoal/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="relative w-full max-w-6xl max-h-[92dvh] bg-canvas border-2 border-charcoal rounded-3xl shadow-tactile-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 bg-white border-b-1.5 border-charcoal">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-[#2F4858] border border-charcoal" />
                <h2 className="text-sm font-black tracking-tight text-ink-primary uppercase">
                  My PDF Vault (Verified Local Disk Storage)
                </h2>
              </div>
              <button
                onClick={() => setActiveDrawer(null)}
                className="p-1.5 rounded-xl bg-card border-1.5 border-charcoal text-ink-primary hover:bg-red-50 hover:text-red-700 shadow-tactile-sm transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <PdfVaultFeature />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

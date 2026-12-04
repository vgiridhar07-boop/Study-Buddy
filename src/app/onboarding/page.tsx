'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { logTelemetry } from '@/lib/logger';
import {
  INDIAN_STATES_AND_UTS,
  SUPPORTED_LANGUAGES,
  GRADE_SUBJECT_MAP,
  OnboardingProfileSchema,
  type OnboardingProfileInput,
} from '@/types/curriculum.types';
import { BoardType, StudyHorizon } from '@/types/database.types';
import { useStudyStore } from '@/store/useStudyStore';
import {
  BoardCategory,
  getStreamOptions,
  IntermediateGroup,
} from '@/config/indianEducationStructure';
import {
  BookOpen,
  Check,
  ChevronRight,
  ChevronLeft,
  Globe,
  GraduationCap,
  Loader2,
} from 'lucide-react';

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [initLogs, setInitLogs] = useState<string[]>([]);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Form State
  const [fullName, setFullName] = useState<string>('');
  const [classGrade, setClassGrade] = useState<number>(10);
  const [board, setBoard] = useState<BoardType>('CBSE');
  const [selectedState, setSelectedState] = useState<string>('Delhi (NCT)');
  const [stateFilter, setStateFilter] = useState<string>('');
  const [streamGroup, setStreamGroup] = useState<IntermediateGroup>('MPC');
  const [targetSubjects, setTargetSubjects] = useState<string[]>([]);
  const [preferredLanguage, setPreferredLanguage] = useState<string>('English');
  const [studyHorizonDays, setStudyHorizonDays] = useState<StudyHorizon>(60);
  const [academicYear, setAcademicYear] = useState<string>('2026-2027');

  const boardCat: BoardCategory =
    board === 'State Board' ? 'STATE_BOARD' : board === 'ICSE' ? 'ICSE' : 'CBSE';
  const filteredStatesList = React.useMemo(() => {
    const allStates: readonly string[] = INDIAN_STATES_AND_UTS;
    const q = stateFilter.trim().toLowerCase();
    if (!q) return allStates;
    return allStates.filter((s) => s.toLowerCase().includes(q));
  }, [stateFilter]);
  const streamChoices = React.useMemo(
    () => (classGrade >= 11 ? getStreamOptions(selectedState, boardCat, `Class ${classGrade}`) : []),
    [boardCat, classGrade, selectedState]
  );

  // Load existing user details
  useEffect(() => {
    async function loadUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/login');
        return;
      }

      const metaName = user.user_metadata?.full_name as string | undefined;
      if (metaName) {
        setFullName(metaName);
      }
    }
    loadUser();
  }, [router, supabase]);

  const availableSubjects = React.useMemo(() => {
    if (classGrade <= 5) return GRADE_SUBJECT_MAP.primary;
    if (classGrade <= 8) return GRADE_SUBJECT_MAP.middle;
    if (classGrade <= 10) return GRADE_SUBJECT_MAP.secondary;
    return Array.from(
      new Set([
        ...GRADE_SUBJECT_MAP.higherSecondaryScience,
        ...GRADE_SUBJECT_MAP.higherSecondaryCommerce,
        ...GRADE_SUBJECT_MAP.higherSecondaryHumanities,
      ])
    );
  }, [classGrade]);

  useEffect(() => {
    if (targetSubjects.length === 0 || !targetSubjects.some((s) => availableSubjects.includes(s))) {
      setTargetSubjects(availableSubjects.slice(0, 4));
    }
  }, [availableSubjects, targetSubjects]);

  const toggleSubject = (subject: string) => {
    if (targetSubjects.includes(subject)) {
      if (targetSubjects.length === 1) return;
      setTargetSubjects(targetSubjects.filter((s) => s !== subject));
    } else {
      setTargetSubjects([...targetSubjects, subject]);
    }
  };

  const handleNext = () => {
    setErrorNotice(null);

    if (currentStep === 1) {
      if (!fullName.trim()) {
        setErrorNotice('Please provide your full student name.');
        return;
      }
      if (!selectedState) {
        setErrorNotice('Please select your state or union territory.');
        return;
      }
    }

    if (currentStep === 2) {
      if (targetSubjects.length === 0) {
        setErrorNotice('Select at least one subject to proceed.');
        return;
      }
    }

    if (currentStep === 3) {
      handleFinalSubmission();
      return;
    }

    setCurrentStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setErrorNotice(null);
    setCurrentStep((prev) => Math.max(1, prev - 1));
  };

  const handleFinalSubmission = async () => {
    setIsSubmitting(true);
    setCurrentStep(4);
    setErrorNotice(null);

    const payload: OnboardingProfileInput = {
      fullName,
      classGrade,
      board,
      state: selectedState,
      targetSubjects,
      preferredLanguage: preferredLanguage as (typeof SUPPORTED_LANGUAGES)[number],
      studyHorizonDays,
      academicYear,
      gradeOrInterYear:
        boardCat === 'STATE_BOARD' &&
        (selectedState === 'Andhra Pradesh' || selectedState === 'Telangana') &&
        classGrade >= 11
          ? classGrade === 11
            ? 'Intermediate 1st Year'
            : 'Intermediate 2nd Year'
          : `Class ${classGrade}`,
      intermediateGroup: classGrade >= 11 ? streamGroup : 'GENERAL',
    };

    const validation = OnboardingProfileSchema.safeParse(payload);
    if (!validation.success) {
      setErrorNotice(validation.error.errors[0].message);
      setIsSubmitting(false);
      setCurrentStep(3);
      return;
    }

    try {
      setInitLogs((prev) => [...prev, 'Registering academic profile in PostgreSQL store...']);
      const profileRes = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!profileRes.ok) {
        throw new Error('Failed to update student profile');
      }
      setInitLogs((prev) => [...prev, 'Academic profile locked and verified.']);

      setInitLogs((prev) => [
        ...prev,
        `Synchronizing ${board} Class ${classGrade} syllabus tree for ${targetSubjects.length} subjects...`,
      ]);

      const syncRes = await fetch('/api/syllabus/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          board,
          classGrade,
          state: selectedState,
          subjects: targetSubjects,
          academicYear,
          studyHorizonDays,
        }),
      });

      if (!syncRes.ok) {
        throw new Error('Syllabus synchronization failed');
      }
      setInitLogs((prev) => [...prev, 'Official curriculum nodes mapped to 3D orbital trajectory.']);

      setInitLogs((prev) => [
        ...prev,
        `Generating ${studyHorizonDays}-day micro-learning partitions and PYQ vector links...`,
      ]);

      try {
        await fetch('/api/schedule/regenerate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            academicContext: {
              state: selectedState,
              board,
              classGrade: `Class ${classGrade}`,
              subject: targetSubjects[0] || 'Physics',
            },
          }),
        });
      } catch (schedErr) {
        console.warn('[Onboarding] Schedule initialization warning:', schedErr);
      }

      setInitLogs((prev) => [
        ...prev,
        `Configuring multilingual translation bridge for ${preferredLanguage}...`,
      ]);

      setInitLogs((prev) => [...prev, 'Autonomous curriculum engine ready. Launching dashboard...']);

      useStudyStore.getState().setAcademicContext({
        state: selectedState,
        board: boardCat,
        classGrade: payload.gradeOrInterYear || `Class ${classGrade}`,
        intermediateGroup: classGrade >= 11 ? streamGroup : 'GENERAL',
        subject: targetSubjects[0] || 'Science',
        preferredLanguage,
      });

      logTelemetry('Onboarding', 'INFO', 'Onboarding completed successfully', {
        classGrade,
        board,
        state: selectedState,
      });

      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      logTelemetry('Onboarding', 'ERROR', 'Failure during onboarding initialization', {}, err);
      setErrorNotice(
        err instanceof Error ? err.message : 'Error initializing curriculum engine. Please retry.'
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-8 bg-paper">
      <div className="w-full max-w-3xl">
        {/* Progress Header */}
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-linen px-3.5 py-1 text-xs font-bold text-ink mb-2">
            <BookOpen className="h-3.5 w-3.5 text-book-terracotta" />
            <span>SmartEdu Study Room Calibration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Configure Your Academic Trajectory
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            Tailor board requirements, target subjects, and learning velocity
          </p>

          {/* Stepper Dots */}
          <div className="mt-4 flex items-center justify-center gap-2">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                className={`h-2 rounded-full border border-ink transition-all duration-300 ${
                  currentStep === step
                    ? 'w-10 bg-book-terracotta'
                    : currentStep > step
                    ? 'w-6 bg-book-sage'
                    : 'w-6 bg-linen'
                }`}
              />
            ))}
          </div>
        </div>

        {errorNotice && (
          <div className="mb-4 rounded-xl border-2 border-book-terracotta bg-linen p-3 text-xs font-bold text-book-terracotta">
            {errorNotice}
          </div>
        )}

        <StorybookCard className="p-6 sm:p-8">
          {/* STEP 1: Academic Identity */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div className="border-b-2 border-kraft pb-3">
                <h2 className="text-base font-bold text-ink flex items-center gap-2">
                  <GraduationCap className="h-5 w-5 text-book-terracotta" />
                  <span>Step 1: Academic Identity</span>
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Specify your active grade, educational board, and regional syllabus jurisdiction
                </p>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-ink block mb-1">
                    Student Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter student name"
                    className="w-full rounded-xl border-2 border-kraft bg-paper px-4 py-2 text-xs font-medium text-ink placeholder-ink-muted focus:border-ink focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-ink block mb-1.5">
                    Step 1A — Type of Study / Education Board
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'CBSE', title: 'CBSE', sub: 'NCERT Curriculum' },
                        { id: 'ICSE', title: 'ICSE / ISC', sub: 'CISCE Schools' },
                        { id: 'State Board', title: 'State Board', sub: 'SCERT / State Govt' },
                      ] as const
                    ).map((opt) => {
                      const active = board === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setBoard(opt.id)}
                          className={`rounded-xl border-2 p-2.5 text-left transition-all ${
                            active
                              ? 'border-ink bg-book-terracotta text-white shadow-tactile-sm'
                              : 'border-kraft bg-paper text-ink hover:border-ink'
                          }`}
                        >
                          <div className="text-xs font-extrabold">{opt.title}</div>
                          <div className={`text-[11px] ${active ? 'text-white/90' : 'text-ink-muted'}`}>
                            {opt.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-ink block mb-1">
                      Class / Grade
                    </label>
                    <select
                      value={classGrade}
                      onChange={(e) => setClassGrade(Number(e.target.value))}
                      className="w-full rounded-xl border-2 border-kraft bg-paper px-3 py-2 text-xs font-bold text-ink focus:border-ink focus:outline-none"
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((grade) => (
                        <option key={grade} value={grade}>
                          Class {grade}
                        </option>
                      ))}
                    </select>
                  </div>

                  {classGrade >= 11 && streamChoices.length > 0 ? (
                    <div>
                      <label className="text-xs font-bold text-ink block mb-1">
                        Stream / Group
                      </label>
                      <select
                        value={streamGroup}
                        onChange={(e) => setStreamGroup(e.target.value as IntermediateGroup)}
                        className="w-full rounded-xl border-2 border-kraft bg-paper px-3 py-2 text-xs font-bold text-ink focus:border-ink focus:outline-none"
                      >
                        {streamChoices.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="text-xs font-bold text-ink block mb-1">
                        Academic Year
                      </label>
                      <select
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        className="w-full rounded-xl border-2 border-kraft bg-paper px-3 py-2 text-xs font-bold text-ink focus:border-ink focus:outline-none"
                      >
                        <option value="2026-2027">2026 - 2027 (Active Cycle)</option>
                        <option value="2025-2026">2025 - 2026</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-ink block mb-1">
                      Search State / UT (28 States + 8 UTs)
                    </label>
                    <input
                      type="text"
                      value={stateFilter}
                      onChange={(e) => setStateFilter(e.target.value)}
                      placeholder="Filter state or UT..."
                      className="w-full rounded-xl border-2 border-kraft bg-paper px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink block mb-1">
                      State / Union Territory {board === 'State Board' ? '(Required)' : '(Recommended)'}
                    </label>
                    <select
                      value={selectedState}
                      onChange={(e) => setSelectedState(e.target.value)}
                      className="w-full rounded-xl border-2 border-kraft bg-paper px-3 py-2 text-xs font-bold text-ink focus:border-ink focus:outline-none max-h-48"
                    >
                      {filteredStatesList.map((stateName) => (
                        <option key={stateName} value={stateName}>
                          {stateName}
                        </option>
                      ))}
                      {!filteredStatesList.includes(selectedState) && (
                        <option value={selectedState}>{selectedState}</option>
                      )}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Subject Matrix */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="border-b-2 border-kraft pb-3">
                <h2 className="text-base font-bold text-ink flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-book-sage" />
                  <span>Step 2: Subject Matrix</span>
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Choose the subjects you are targeting for Class {classGrade} ({board})
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-ink block mb-2.5">
                  Click to toggle target subjects:
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {availableSubjects.map((subj) => {
                    const isSelected = targetSubjects.includes(subj);
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => toggleSubject(subj)}
                        className={`tactile-btn p-3 text-left text-xs font-bold transition-all justify-between ${
                          isSelected
                            ? 'bg-book-sage text-white'
                            : 'bg-paper text-ink hover:bg-linen'
                        }`}
                      >
                        <span className="truncate">{subj}</span>
                        {isSelected && <Check className="h-4 w-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-ink-muted">
                  Selected {targetSubjects.length} of {availableSubjects.length} subjects
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: Language & Velocity */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div className="border-b-2 border-kraft pb-3">
                <h2 className="text-base font-bold text-ink flex items-center gap-2">
                  <Globe className="h-5 w-5 text-book-ochre" />
                  <span>Step 3: Native Language & Velocity</span>
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Configure real-time translation language and completion horizon
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-ink block mb-2">
                    Primary Regional / Native Language
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {SUPPORTED_LANGUAGES.map((lang) => {
                      const isSelected = preferredLanguage === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setPreferredLanguage(lang)}
                          className={`tactile-btn p-2.5 text-center text-xs font-bold transition-all ${
                            isSelected
                              ? 'bg-book-ochre text-white'
                              : 'bg-paper text-ink hover:bg-linen'
                          }`}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-ink block mb-2">
                    Study Horizon & Velocity Track
                  </label>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {[
                      {
                        days: 30 as StudyHorizon,
                        title: '30 Days',
                        subtitle: 'Intensive Crash Track',
                        desc: 'Rapid high-yield coverage of high-weightage chapters',
                      },
                      {
                        days: 60 as StudyHorizon,
                        title: '60 Days',
                        subtitle: 'Balanced Mastery',
                        desc: 'Optimal balance of theory, numericals, and weekly pop quizzes',
                      },
                      {
                        days: 90 as StudyHorizon,
                        title: '90 Days',
                        subtitle: 'Deep Comprehensive',
                        desc: 'Exhaustive syllabus coverage with full derivations and PYQs',
                      },
                    ].map((track) => {
                      const isSelected = studyHorizonDays === track.days;
                      return (
                        <button
                          key={track.days}
                          type="button"
                          onClick={() => setStudyHorizonDays(track.days)}
                          className={`tactile-btn p-3.5 text-left transition-all flex flex-col justify-start items-start ${
                            isSelected
                              ? 'bg-book-terracotta text-white'
                              : 'bg-paper text-ink hover:bg-linen'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="text-sm font-extrabold">{track.title}</span>
                            {isSelected && <Check className="h-4 w-4" />}
                          </div>
                          <div className="text-xs font-bold mt-1 opacity-90">{track.subtitle}</div>
                          <p className="mt-1 text-[11px] opacity-80 leading-tight">{track.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Live Initialization Telemetry */}
          {currentStep === 4 && (
            <div className="space-y-4 py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-ink bg-[#F6E2D0] shadow-tactile">
                <Loader2 className="h-7 w-7 animate-spin text-ink" />
              </div>

              <div>
                <h2 className="text-lg font-bold text-ink">Calibrating 3D Study Room</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Mapping official board syllabus nodes and companion knowledge base
                </p>
              </div>

              <div className="rounded-xl border-2 border-kraft bg-paper p-4 text-left font-mono text-xs text-ink space-y-1.5 max-h-48 overflow-y-auto">
                {initLogs.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="text-book-terracotta font-bold shrink-0">&gt;</span>
                    <span>{log}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Controls Footer */}
          {currentStep < 4 && (
            <div className="mt-6 flex items-center justify-between border-t-2 border-kraft pt-4">
              <button
                type="button"
                onClick={handleBack}
                disabled={currentStep === 1 || isSubmitting}
                className="tactile-btn bg-linen px-4 py-2 text-xs text-ink gap-1 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={isSubmitting}
                className="tactile-btn bg-book-terracotta px-5 py-2 text-xs text-white gap-1.5"
              >
                <span>{currentStep === 3 ? 'Enter 3D Study Room' : 'Continue'}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </StorybookCard>
      </div>
    </div>
  );
}

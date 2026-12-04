'use client';

import React, { useState, useEffect } from 'react';
import { useStudyStore, QuizQuestionItem } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { MarkTier } from '@/types/database.types';
import {
  memoryEngine,
  UniqueQuizQuestion,
} from '@/services/studyBuddyMemoryEngine';
import {
  Award,
  CheckCircle,
  HelpCircle,
  Layers,
  RotateCcw,
  Sparkles,
  Target,
  ArrowRight,
  Clock,
  Zap,
  BookOpen,
  Calendar,
} from 'lucide-react';

export const ExamsFeature: React.FC = () => {
  const {
    activeQuizTier,
    setActiveQuizTier,
    selectedAnswers,
    selectQuizAnswer,
    quizSubmitted,
    submitQuiz,
    resetQuiz,
    boardCategory,
    selectedState,
    activeSubject,
    classGrade,
  } = useStudyStore();

  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  // Active Tab: 'TODAY_UNIQUE' | 'WEEKEND_TEST' | 'PAST_ARCHIVE'
  const [activeTab, setActiveTab] = useState<'TODAY_UNIQUE' | 'WEEKEND_TEST' | 'PAST_ARCHIVE'>('TODAY_UNIQUE');

  // Dynamic unique questions generated for today
  const [questions, setQuestions] = useState<UniqueQuizQuestion[]>([]);
  const [todayScore, setTodayScore] = useState<number | null>(null);
  const [showPedagogicalTips, setShowPedagogicalTips] = useState(false);

  const activeChapterTitle = 'Electric Charges and Fields';

  const loadWeekendTest = async () => {
    try {
      const res = await fetch('/api/quizzes/weekend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: activeSubject,
          chapters: [activeChapterTitle, 'Electrostatic Potential and Capacitance'],
          questionCount: 12,
          durationMinutes: 45,
          board: boardCategory,
        }),
      });
      const json = await res.json();
      if (json.data?.questions && json.data.questions.length > 0) {
        setQuestions(json.data.questions);
      }
    } catch {
      // Fallback
    }
    resetQuiz();
    setTodayScore(null);
  };

  // Load questions from backend API route on mount or tier change
  const loadDailyQuestions = async (tier: MarkTier | 'ALL') => {
    try {
      const res = await fetch('/api/quizzes/daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: activeSubject,
          chapterTitle: activeChapterTitle,
          tier,
        }),
      });
      const json = await res.json();
      if (json.data?.questions && json.data.questions.length > 0) {
        setQuestions(json.data.questions);
      } else {
        const generated = memoryEngine.generateDailyUniqueQuiz(
          activeSubject,
          activeChapterTitle,
          tier === 'ALL' ? undefined : (tier as 1 | 2 | 4 | 8)
        );
        setQuestions(generated);
      }
    } catch {
      const generated = memoryEngine.generateDailyUniqueQuiz(
        activeSubject,
        activeChapterTitle,
        tier === 'ALL' ? undefined : (tier as 1 | 2 | 4 | 8)
      );
      setQuestions(generated);
    }
    resetQuiz();
    setTodayScore(null);
  };

  useEffect(() => {
    loadDailyQuestions(activeQuizTier);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubject, classGrade, activeQuizTier]);

  const handleTierChange = (tier: MarkTier | 'ALL') => {
    setActiveQuizTier(tier);
    loadDailyQuestions(tier);
  };

  const handleSelectOption = (qId: string, optIdx: number) => {
    if (quizSubmitted) return;
    selectQuizAnswer(qId, optIdx);
  };

  const handleSubmitQuiz = async () => {
    setRobotEmotion('thinking');
    setRobotSpeech('Grading quiz server-side and calculating board criteria score...');

    try {
      const res = await fetch('/api/quizzes/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: activeSubject,
          chapterTitle: activeChapterTitle,
          answers: selectedAnswers,
          questionHashes: questions.map((q) => q.hash),
          timeSpentSeconds: 180,
        }),
      });

      const json = await res.json();
      if (json.data) {
        const { scoredMarks, totalMarks, percentage, feedback } = json.data;
        submitQuiz(scoredMarks);
        setTodayScore(scoredMarks);

        if (percentage >= 80) {
          setRobotEmotion('celebrating');
          setRobotSpeech(
            feedback ||
              `Spectacular! You scored ${scoredMarks} out of ${totalMarks} (${percentage}%)! Advancing to the next mastery tier.`
          );
        } else {
          setRobotEmotion('talking');
          setRobotSpeech(
            feedback ||
              `Good effort! You scored ${scoredMarks} out of ${totalMarks}. Review the pedagogical tips below to master the concepts.`
          );
        }
        return;
      }
    } catch (err) {
      console.warn('[ExamsFeature] Server grading fallback:', err);
    }

    // Client grading fallback
    let score = 0;
    let totalMarks = 0;
    questions.forEach((q) => {
      totalMarks += q.marks;
      if (selectedAnswers[q.id] === q.correctOptionIndex) {
        score += q.marks;
      }
    });

    submitQuiz(score);
    setTodayScore(score);
    const percentage = totalMarks > 0 ? (score / totalMarks) * 100 : 0;

    if (percentage >= 80) {
      setRobotEmotion('celebrating');
      setRobotSpeech(
        `Spectacular! You scored ${score} out of ${totalMarks} (${Math.round(percentage)}%) on today's unique quiz! You are advancing rapidly towards Grand Master rank.`
      );
    } else {
      setRobotEmotion('talking');
      setRobotSpeech(
        `Great effort! You scored ${score} out of ${totalMarks}. Review the pedagogical tips below to master the concepts you missed.`
      );
    }

    memoryEngine.recordCompletedSection({
      lessonId: `lesson_${activeSubject}_1`,
      sectionId: `sec_${Date.now()}`,
      chapterTitle: activeChapterTitle,
      subject: activeSubject,
      completedAt: new Date().toISOString(),
      masteryScore: Math.round(percentage),
      timeSpentSeconds: 300,
      notesReadCount: 1,
    });
  };

  const handleRegenerateFresh = () => {
    setRobotEmotion('thinking');
    setRobotSpeech('Generating brand new, non-repeating questions with fresh numerical values and scenarios...');
    loadDailyQuestions(activeQuizTier);
  };

  const totalPossible = questions.reduce((acc, q) => acc + q.marks, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 animate-fade-in">
      {/* Top Banner (Matte Mint Sage #4E876C) */}
      <div className="rounded-2xl border-2 border-charcoal bg-book-sage p-6 text-white shadow-tactile">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-lg border-2 border-charcoal bg-cotton px-3 py-1 text-xs font-bold text-charcoal mb-2">
              Book 3: Daily Unique Quizzes & Non-Repeating Questions
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Daily Practice Arena: {selectedState} ({boardCategory})
            </h1>
            <p className="text-xs sm:text-sm text-alabaster/90 mt-1">
              Guaranteed unique daily questions • Tiered 1M, 2M, 4M & 8M board rubrics • {classGrade} {activeSubject}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleRegenerateFresh}
              className="tactile-btn bg-cotton px-4 py-2 text-xs text-charcoal gap-1.5"
            >
              <RotateCcw className="h-4 w-4 text-book-clay" />
              <span>Generate Fresh Set ↺</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs & Tier Selector Deck */}
      <div className="storybook-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Tier Selector Buttons (Strict Nordic Matte) */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-charcoal uppercase mr-1">
            Exam Tier:
          </span>

          {(['ALL', 1, 2, 4, 8] as const).map((tier) => (
            <button
              key={tier}
              onClick={() => handleTierChange(tier)}
              className={`tactile-btn px-3 py-1.5 text-xs font-bold ${
                activeQuizTier === tier
                  ? 'bg-book-sage text-white font-black'
                  : 'bg-cotton text-charcoal hover:border-charcoal'
              }`}
            >
              {tier === 'ALL' ? 'All Tiers' : `${tier} Mark (${tier}M)`}
            </button>
          ))}
        </div>

        {/* View Archive Switcher */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setActiveTab('TODAY_UNIQUE');
              loadDailyQuestions(activeQuizTier);
            }}
            className={`tactile-btn px-3.5 py-1.5 text-xs ${
              activeTab === 'TODAY_UNIQUE'
                ? 'bg-book-amber text-white font-bold'
                : 'bg-cotton text-charcoal'
            }`}
          >
            Daily Quiz
          </button>

          <button
            onClick={() => {
              setActiveTab('WEEKEND_TEST');
              loadWeekendTest();
            }}
            className={`tactile-btn px-3.5 py-1.5 text-xs ${
              activeTab === 'WEEKEND_TEST'
                ? 'bg-book-amber text-white font-bold'
                : 'bg-cotton text-charcoal'
            }`}
          >
            Weekend Assessment (Multi-Chapter)
          </button>

          <button
            onClick={() => setActiveTab('PAST_ARCHIVE')}
            className={`tactile-btn px-3.5 py-1.5 text-xs ${
              activeTab === 'PAST_ARCHIVE'
                ? 'bg-book-amber text-white font-bold'
                : 'bg-cotton text-charcoal'
            }`}
          >
            Past Quizzes Archive
          </button>
        </div>
      </div>

      {/* TAB 1: TODAY'S UNIQUE QUIZ */}
      {activeTab === 'TODAY_UNIQUE' && (
        <div className="space-y-5">
          {/* Questions List */}
          <div className="space-y-4">
            {questions.map((q, idx) => {
              const selectedOpt = selectedAnswers[q.id];
              const isAnswered = selectedOpt !== undefined;

              return (
                <StorybookCard key={q.id} className="p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3 border-b border-pewter pb-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg border-2 border-charcoal bg-cotton text-xs font-black text-charcoal">
                        {idx + 1}
                      </span>
                      <span className="rounded bg-book-sage px-2 py-0.5 text-[10px] font-black text-white">
                        {q.marks} Mark ({q.tier}M)
                      </span>
                      <span className="text-[10px] font-bold text-charcoal-muted">
                        Seed Hash: {q.hash}
                      </span>
                    </div>

                    {quizSubmitted && (
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                          selectedOpt === q.correctOptionIndex
                            ? 'bg-book-sage text-white'
                            : 'bg-book-clay text-white'
                        }`}
                      >
                        {selectedOpt === q.correctOptionIndex ? 'Correct (+ ' + q.marks + 'M)' : 'Incorrect (0M)'}
                      </span>
                    )}
                  </div>

                  {/* Question Stem */}
                  <div className="text-sm font-bold text-charcoal leading-relaxed">
                    {q.question}
                  </div>

                  {/* Multiple Choice Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, optIdx) => {
                      const isSelected = selectedOpt === optIdx;
                      const isCorrect = optIdx === q.correctOptionIndex;

                      let optBorder = 'border-pewter';
                      let optBg = 'bg-alabaster';
                      let optText = 'text-charcoal';

                      if (isSelected) {
                        optBorder = 'border-charcoal ring-2 ring-charcoal';
                        optBg = 'bg-cotton font-bold shadow-tactile-sm';
                      }

                      if (quizSubmitted) {
                        if (isCorrect) {
                          optBorder = 'border-book-sage ring-2 ring-book-sage';
                          optBg = 'bg-cotton font-bold text-book-sage';
                        } else if (isSelected && !isCorrect) {
                          optBorder = 'border-book-clay ring-2 ring-book-clay';
                          optBg = 'bg-cotton font-bold text-book-clay';
                        }
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => handleSelectOption(q.id, optIdx)}
                          disabled={quizSubmitted}
                          className={`storybook-sheet p-3.5 text-left text-xs transition-all flex items-start gap-2.5 ${optBorder} ${optBg} ${optText} ${
                            !quizSubmitted ? 'hover:border-charcoal hover:scale-[1.01]' : 'cursor-default'
                          }`}
                        >
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-charcoal bg-cotton text-[10px] font-bold">
                            {String.fromCharCode(65 + optIdx)}
                          </span>
                          <span className="leading-snug">{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Detailed Step-by-Step Marking Explanation (Visible after submit) */}
                  {quizSubmitted && (
                    <div className="rounded-xl border-2 border-pewter bg-pebble/50 p-4 space-y-2 text-xs animate-fade-in">
                      <div className="font-extrabold text-charcoal flex items-center gap-1.5">
                        <CheckCircle className="h-4 w-4 text-book-sage" />
                        <span>Official Marking Key & Derivation:</span>
                      </div>
                      <p className="text-charcoal leading-relaxed">{q.explanation}</p>
                      <div className="rounded-lg border border-pewter bg-cotton p-2.5 text-[11px] text-book-harbor font-semibold">
                        💡 <strong>Pedagogical Tip: </strong> {q.pedagogicalTip}
                      </div>
                    </div>
                  )}
                </StorybookCard>
              );
            })}
          </div>

          {/* Submit & Score Deck */}
          <div className="storybook-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-charcoal-muted">
                {Object.keys(selectedAnswers).length} of {questions.length} questions answered
              </div>
              {quizSubmitted && todayScore !== null && (
                <div className="text-lg font-black text-charcoal mt-1">
                  Final Score: <span className="text-book-sage">{todayScore}</span> / {totalPossible} Marks ({Math.round((todayScore / totalPossible) * 100)}%)
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              {!quizSubmitted ? (
                <button
                  onClick={handleSubmitQuiz}
                  disabled={Object.keys(selectedAnswers).length === 0}
                  className="tactile-btn bg-book-sage px-6 py-2.5 text-xs text-white font-extrabold"
                >
                  Submit Daily Quiz
                </button>
              ) : (
                <button
                  onClick={handleRegenerateFresh}
                  className="tactile-btn bg-book-amber px-6 py-2.5 text-xs text-white font-extrabold gap-2"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Try Brand New Daily Set ↺</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PAST QUIZZES ARCHIVE */}
      {activeTab === 'PAST_ARCHIVE' && (
        <StorybookCard className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b-2 border-pewter pb-3">
            <h3 className="text-base font-extrabold text-charcoal">
              Historical Daily Quizzes Archive
            </h3>
            <span className="rounded-lg bg-cotton border border-pewter px-3 py-1 text-xs font-bold text-charcoal">
              Lifetime Seen Questions: {memoryEngine.getMemoryGraph().seenQuestionHashes.length}
            </span>
          </div>

          <div className="space-y-3">
            {[
              { date: 'Yesterday (14 Nov)', chapter: 'Real Numbers & Polynomials', score: '5/5 M (100%)', badge: 'Mastered' },
              { date: '13 Nov', chapter: 'Pair of Linear Equations', score: '4/5 M (80%)', badge: 'Completed' },
              { date: '12 Nov', chapter: 'Light: Reflection & Refraction', score: '4/4 M (100%)', badge: 'Mastered' },
            ].map((item, idx) => (
              <div
                key={idx}
                className="storybook-sheet p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-charcoal">{item.date}</span>
                    <span className="rounded bg-book-sage px-2 py-0.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  </div>
                  <div className="text-xs text-charcoal-muted mt-0.5">{item.chapter}</div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-book-sage">{item.score}</span>
                  <button
                    onClick={() => {
                      setActiveTab('TODAY_UNIQUE');
                      handleRegenerateFresh();
                    }}
                    className="tactile-btn bg-cotton px-3 py-1.5 text-xs text-charcoal"
                  >
                    Retake with Fresh Numbers ↺
                  </button>
                </div>
              </div>
            ))}
          </div>
        </StorybookCard>
      )}
    </div>
  );
};

'use client';

import React, { useState, useEffect } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import {
  ScheduledDayPlan,
  memoryEngine,
  DailyMicroDeadline,
} from '@/services/studyBuddyMemoryEngine';
import {
  Calendar,
  Clock,
  RotateCcw,
  BookOpen,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  HelpCircle,
  Sparkles,
  Layers,
  X,
  Target,
} from 'lucide-react';

interface WeeklyScheduleAndHistoryProps {
  onOpenNotes?: (chapterTitle: string) => void;
  onOpenQuiz?: (chapterTitle: string) => void;
}

export const WeeklyScheduleAndHistory: React.FC<WeeklyScheduleAndHistoryProps> = ({
  onOpenNotes,
  onOpenQuiz,
}) => {
  const { activeSubject, classGrade, selectedState, boardCategory } = useStudyStore();
  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [schedule, setSchedule] = useState<ScheduledDayPlan[]>([]);
  const [selectedDayPlan, setSelectedDayPlan] = useState<ScheduledDayPlan | null>(null);

  // Re-learning modal state
  const [relearnData, setRelearnData] = useState<{
    chapterTitle: string;
    styleName: string;
    explanationMarkdown: string;
    quickCheckQuestion: string;
    quickCheckAnswer: string;
  } | null>(null);

  // Past notes snapshot modal state
  const [pastSnapshot, setPastSnapshot] = useState<{
    dateStr: string;
    chapterTitle: string;
    snapshotText: string;
  } | null>(null);

  // Refresh schedule whenever weekOffset or subject changes from live backend API
  useEffect(() => {
    let isMounted = true;
    async function fetchSchedule() {
      try {
        const res = await fetch(
          `/api/schedule/weekly?weekOffset=${weekOffset}&subject=${encodeURIComponent(
            activeSubject
          )}&classGrade=${encodeURIComponent(classGrade)}`
        );
        const json = await res.json();
        if (isMounted && json.data?.schedule && json.data.schedule.length > 0) {
          setSchedule(json.data.schedule);
          const todayOrFirst = json.data.schedule.find((p: any) => p.isToday) || json.data.schedule[0];
          setSelectedDayPlan(todayOrFirst);
          return;
        }
      } catch (err) {
        // Fallback to local memory engine
      }

      if (isMounted) {
        const plans = memoryEngine.getWeeklySchedule(activeSubject, classGrade, weekOffset);
        setSchedule(plans);
        const todayOrFirst = plans.find((p) => p.isToday) || plans[0];
        setSelectedDayPlan(todayOrFirst);
      }
    }

    fetchSchedule();
    return () => {
      isMounted = false;
    };
  }, [activeSubject, classGrade, weekOffset]);

  const handleSelectDay = (plan: ScheduledDayPlan) => {
    setSelectedDayPlan(plan);
    if (plan.isToday) {
      setRobotEmotion('talking');
      setRobotSpeech(
        `Today is ${plan.dayOfWeek}! We have 3 daily target deadlines to conquer in ${plan.chapterTitle}.`
      );
    } else if (plan.isPast) {
      setRobotEmotion('celebrating');
      setRobotSpeech(
        `Time travel to ${plan.displayDate}! You can review your past notes or re-learn this section with brand new examples.`
      );
    } else {
      setRobotEmotion('curious');
      setRobotSpeech(
        `Previewing upcoming study plan for ${plan.displayDate}. Stay consistent and keep your streak!`
      );
    }
  };

  const handleTriggerRelearn = (chapterTitle: string) => {
    setRobotEmotion('thinking');
    setRobotSpeech(
      `Starting Adaptive Re-Learning for ${chapterTitle}. Rotating pedagogical style with fresh examples!`
    );

    const result = memoryEngine.relearnSection(activeSubject, chapterTitle);
    setRelearnData({
      chapterTitle,
      styleName: result.freshExplanation.styleName,
      explanationMarkdown: result.freshExplanation.explanationMarkdown,
      quickCheckQuestion: result.freshExplanation.quickCheckQuestion,
      quickCheckAnswer: result.freshExplanation.quickCheckAnswer,
    });
  };

  const activeDay = selectedDayPlan || schedule[0];

  return (
    <div className="space-y-6">
      {/* Week Navigator & Historical Archive Header */}
      <div className="storybook-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-pewter pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-charcoal bg-book-amber px-2 py-0.5 text-[10px] font-black uppercase text-white">
                Mon - Sun Cycle
              </span>
              <span className="text-xs font-bold text-charcoal-muted">
                Automated 7-Day Study Scheduler
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-charcoal mt-1">
              Weekly Learning Schedule & Archive
            </h2>
            <p className="text-xs text-charcoal-muted">
              {weekOffset === 0
                ? 'Current Week Schedule with Live Micro-Deadlines'
                : weekOffset < 0
                ? `Historical Time-Travel: ${Math.abs(weekOffset)} week(s) ago`
                : `Future Preview: +${weekOffset} week(s) ahead`}
            </p>
          </div>

          {/* Time-Travel Offset Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setWeekOffset((prev) => prev - 1)}
              className="tactile-btn bg-cotton px-3 py-1.5 text-xs text-charcoal gap-1"
              title="Time-Travel: Previous Week"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous Week</span>
            </button>

            {weekOffset !== 0 && (
              <button
                onClick={() => setWeekOffset(0)}
                className="tactile-btn bg-book-amber px-3 py-1.5 text-xs text-white"
              >
                Today (Current)
              </button>
            )}

            <button
              onClick={() => setWeekOffset((prev) => prev + 1)}
              className="tactile-btn bg-cotton px-3 py-1.5 text-xs text-charcoal gap-1"
              title="Preview Next Week"
            >
              <span>Next Week</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 7-Day Visual Row (Mon - Sun) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
          {schedule.map((day) => {
            const isSelected = selectedDayPlan?.dateString === day.dateString;
            let borderClass = 'border-pewter';
            let bgClass = 'bg-pebble/40';

            if (day.isToday) {
              borderClass = 'border-book-amber ring-2 ring-book-amber';
              bgClass = 'bg-cotton shadow-tactile-sm';
            } else if (day.isCompleted) {
              borderClass = 'border-book-sage';
              bgClass = 'bg-cotton';
            }

            if (isSelected) {
              bgClass += ' ring-2 ring-charcoal';
            }

            return (
              <div
                key={day.dateString}
                onClick={() => handleSelectDay(day)}
                className={`storybook-sheet p-3 cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between ${borderClass} ${bgClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <span className="text-[10px] font-black uppercase text-charcoal">
                      {day.dayOfWeek.slice(0, 3)}
                    </span>
                    {day.isToday && (
                      <span className="rounded bg-book-amber px-1.5 py-0.2 text-[9px] font-black text-white">
                        Today
                      </span>
                    )}
                    {day.isCompleted && !day.isToday && (
                      <CheckCircle className="h-3 w-3 text-book-sage shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] font-bold text-charcoal line-clamp-1">
                    {day.displayDate}
                  </div>
                  <div className="text-[10px] text-charcoal-muted mt-1 line-clamp-2">
                    {day.chapterTitle}
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-pewter/60 flex items-center justify-between text-[9px]">
                  <span
                    className={
                      day.dayType === 'REGULAR_LESSON'
                        ? 'text-book-harbor font-bold'
                        : day.dayType === 'REVISION_REPAIR'
                        ? 'text-book-sage font-black'
                        : 'text-book-clay font-black'
                    }
                  >
                    {day.dayType === 'REGULAR_LESSON'
                      ? 'Lesson'
                      : day.dayType === 'REVISION_REPAIR'
                      ? 'Revision'
                      : 'Boss'}
                  </span>
                  {day.quizScore && (
                    <span className="font-bold text-charcoal">
                      {day.quizScore.scored}/{day.quizScore.total}M
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Detail & Live Micro-Deadlines Deck */}
      {activeDay && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Scheduled Day Info & Time-Travel Actions */}
          <div className="storybook-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b-2 border-pewter pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-book-amber">
                  Day Focus ({activeDay.dayOfWeek})
                </span>
                <h3 className="text-base font-extrabold text-charcoal">
                  {activeDay.displayDate}
                </h3>
              </div>
              <span className="rounded-lg border border-charcoal bg-cotton px-2.5 py-1 text-xs font-bold text-charcoal">
                {activeDay.dayType.replace('_', ' ')}
              </span>
            </div>

            <div>
              <div className="text-xs font-bold text-charcoal mb-1">
                Chapter / Section Topic:
              </div>
              <div className="storybook-sheet p-3 text-xs font-bold text-book-harbor leading-snug">
                {activeDay.chapterTitle}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-charcoal mb-2">
                Scheduled Micro-Topics:
              </div>
              <div className="space-y-1.5">
                {activeDay.microTopics.map((topic, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 rounded-lg border border-pewter bg-alabaster p-2 text-xs font-medium text-charcoal"
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-cotton text-[10px] font-bold border border-pewter">
                      {idx + 1}
                    </span>
                    <span>{topic}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Time-Travel Action Buttons (Read Previous Stuff & Re-Learn) */}
            <div className="space-y-2 pt-2 border-t-2 border-pewter">
              <button
                onClick={() => handleTriggerRelearn(activeDay.chapterTitle)}
                className="tactile-btn w-full bg-cotton py-2 text-xs text-charcoal gap-2 border-book-clay"
              >
                <RotateCcw className="h-4 w-4 text-book-clay" />
                <span>Re-Learn This Section ↺</span>
              </button>

              <button
                onClick={() => {
                  if (activeDay.pastNotesSnapshot) {
                    setPastSnapshot({
                      dateStr: activeDay.displayDate,
                      chapterTitle: activeDay.chapterTitle,
                      snapshotText: activeDay.pastNotesSnapshot,
                    });
                  } else if (onOpenNotes) {
                    onOpenNotes(activeDay.chapterTitle);
                  }
                }}
                className="tactile-btn w-full bg-book-sage py-2 text-xs text-white gap-2"
              >
                <BookOpen className="h-4 w-4" />
                <span>Read Notes & Past Snapshot</span>
              </button>

              {onOpenQuiz && (
                <button
                  onClick={() => onOpenQuiz(activeDay.chapterTitle)}
                  className="tactile-btn w-full bg-book-amber py-2 text-xs text-white gap-2"
                >
                  <Target className="h-4 w-4" />
                  <span>Take Today&apos;s Unique Quiz</span>
                </button>
              )}
            </div>
          </div>

          {/* Right 2 Columns: Dynamic Daily Micro-Deadlines (3 Live Deadlines) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="storybook-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-pewter pb-4">
                <div>
                  <span className="rounded bg-book-amber px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
                    Live Velocity Engine
                  </span>
                  <h3 className="text-lg font-extrabold text-charcoal mt-1">
                    Daily Micro-Deadlines for Today
                  </h3>
                  <p className="text-xs text-charcoal-muted">
                    Structured daily checkpoints keeping you ahead of the board exam syllabus
                  </p>
                </div>

                <span className="rounded-xl border-2 border-charcoal bg-cotton px-3 py-1.5 text-xs font-bold text-charcoal flex items-center gap-1.5 shrink-0">
                  <Clock className="h-4 w-4 text-book-amber" />
                  <span>3 Target Checkpoints</span>
                </span>
              </div>

              {/* Deadlines List */}
              <div className="space-y-3">
                {activeDay.dailyDeadlines.map((dl) => (
                  <div
                    key={dl.id}
                    className="storybook-sheet p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-charcoal bg-cotton">
                        <Clock className="h-4 w-4 text-book-amber" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-charcoal">
                            {dl.title}
                          </span>
                          <span className="rounded bg-pebble px-2 py-0.5 text-[10px] font-bold text-charcoal">
                            {dl.formattedTime}
                          </span>
                        </div>
                        <div className="text-[11px] text-charcoal-muted mt-0.5">
                          {dl.description}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:self-center shrink-0">
                      <span className="rounded-lg border border-pewter bg-cotton px-2.5 py-1 text-[11px] font-bold text-book-amber">
                        {dl.statusText}
                      </span>
                      {dl.isCompleted ? (
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-book-sage text-white text-xs font-bold">
                          ✓
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            if (dl.category === 'READING' && onOpenNotes) {
                              onOpenNotes(activeDay.chapterTitle);
                            } else if (dl.category === 'QUIZ' && onOpenQuiz) {
                              onOpenQuiz(activeDay.chapterTitle);
                            } else {
                              handleTriggerRelearn(activeDay.chapterTitle);
                            }
                          }}
                          className="tactile-btn bg-charcoal px-3 py-1 text-xs text-white"
                        >
                          Start
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Adaptive Re-Learning Modal with Fresh Pedagogy */}
      {relearnData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border-2 border-charcoal bg-cotton p-6 shadow-tactile animate-scale-in space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b-2 border-pewter pb-3">
              <div>
                <span className="rounded bg-book-clay px-2 py-0.5 text-[10px] font-black uppercase text-white">
                  Fresh Re-Learning Angle
                </span>
                <h3 className="text-base font-extrabold text-charcoal mt-1">
                  Re-Learning: {relearnData.chapterTitle}
                </h3>
                <p className="text-[11px] text-charcoal-muted">
                  Pedagogical Style: <strong>{relearnData.styleName}</strong>
                </p>
              </div>

              <button
                onClick={() => setRelearnData(null)}
                className="tactile-btn h-7 w-7 rounded-lg text-xs"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Explanation Content */}
            <div className="storybook-sheet p-5 font-sans text-xs text-charcoal leading-relaxed whitespace-pre-wrap">
              {relearnData.explanationMarkdown}
            </div>

            {/* Quick Verification Check */}
            <div className="rounded-xl border-2 border-pewter bg-alabaster p-4 space-y-2">
              <div className="text-xs font-bold text-charcoal flex items-center gap-1.5">
                <HelpCircle className="h-4 w-4 text-book-amber" />
                <span>Verification Check</span>
              </div>
              <div className="text-xs text-charcoal font-semibold">
                {relearnData.quickCheckQuestion}
              </div>
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer font-bold text-book-harbor hover:underline">
                  Reveal Step-by-Step Answer
                </summary>
                <div className="storybook-sheet p-3 mt-1.5 text-xs text-charcoal font-medium">
                  {relearnData.quickCheckAnswer}
                </div>
              </details>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-pewter">
              <button
                onClick={() => setRelearnData(null)}
                className="tactile-btn bg-book-sage px-5 py-2 text-xs text-white"
              >
                I Understand! Mark Re-Learned
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Past Notes Snapshot Modal */}
      {pastSnapshot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border-2 border-charcoal bg-cotton p-6 shadow-tactile animate-scale-in space-y-4">
            <div className="flex items-center justify-between border-b-2 border-pewter pb-3">
              <div>
                <span className="rounded bg-book-sage px-2 py-0.5 text-[10px] font-black uppercase text-white">
                  Historical Archive
                </span>
                <h3 className="text-sm font-extrabold text-charcoal mt-1">
                  Snapshot: {pastSnapshot.chapterTitle}
                </h3>
                <p className="text-[11px] text-charcoal-muted">
                  Recorded on {pastSnapshot.dateStr}
                </p>
              </div>

              <button
                onClick={() => setPastSnapshot(null)}
                className="tactile-btn h-7 w-7 rounded-lg text-xs"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="storybook-sheet p-4 text-xs text-charcoal leading-relaxed">
              {pastSnapshot.snapshotText}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-pewter">
              <button
                onClick={() => setPastSnapshot(null)}
                className="tactile-btn bg-cotton px-4 py-2 text-xs text-charcoal"
              >
                Close Archive
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

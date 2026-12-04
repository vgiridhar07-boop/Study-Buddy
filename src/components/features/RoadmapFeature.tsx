'use client';

import React, { useState } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { BeginnerToMasterPath } from '@/components/features/BeginnerToMasterPath';
import { WeeklyScheduleAndHistory } from '@/components/features/WeeklyScheduleAndHistory';
import {
  Calendar,
  CheckCircle,
  Play,
  Youtube,
  Clock,
  ArrowRight,
  BookOpen,
  Award,
  Zap,
  Layers,
} from 'lucide-react';

export const RoadmapFeature: React.FC = () => {
  const {
    roadmapDays,
    currentDay,
    setCurrentDay,
    toggleDayCompletion,
    boardCategory,
    classGrade,
    selectedState,
    activeSubject,
  } = useStudyStore();

  const { setRobotEmotion, setRobotSpeech, setActiveFeature } = useSpatialStore();

  // Active View Tab: 'WEEKLY' | 'MASTERY_PATH' | 'DAY_FOCUS'
  const [activeTab, setActiveTab] = useState<'WEEKLY' | 'MASTERY_PATH' | 'DAY_FOCUS'>('WEEKLY');

  const activeDayData = roadmapDays.find((d) => d.dayNumber === currentDay) || roadmapDays[0];

  const handleToggle = (dayNum: number) => {
    toggleDayCompletion(dayNum);
    setRobotEmotion('celebrating');
    setRobotSpeech(`Awesome job completing Day ${dayNum}! Steady daily steps guarantee exam excellence.`);
    setTimeout(() => setRobotEmotion('idle'), 3500);
  };

  const handleOpenNotes = (chapterTitle: string) => {
    setActiveFeature('syllabus');
    setRobotEmotion('reading');
    setRobotSpeech(`Opening verified notes for ${chapterTitle} in Book 1!`);
  };

  const handleOpenQuiz = (chapterTitle: string) => {
    setActiveFeature('exams');
    setRobotEmotion('talking');
    setRobotSpeech(`Launching today's unique quiz on ${chapterTitle} in Book 3!`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 animate-fade-in">
      {/* Top Banner (Matte Amber Marigold #D99B38) */}
      <div className="rounded-2xl border-2 border-charcoal bg-book-amber p-6 text-white shadow-tactile">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-lg border-2 border-charcoal bg-cotton px-3 py-1 text-xs font-bold text-charcoal mb-2">
              Book 4: Adaptive Planner & Mastery Path
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Curriculum Roadmap: {selectedState} ({boardCategory})
            </h1>
            <p className="text-xs sm:text-sm text-alabaster/90 mt-1">
              7-Day Automated Scheduler • Beginner-to-Master Skill Tree • {classGrade} {activeSubject}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-xl border-2 border-charcoal bg-cotton px-4 py-2 text-xs font-bold text-charcoal">
              Progress: {roadmapDays.filter((d) => d.isCompleted).length} / {roadmapDays.length} Days Done
            </span>
          </div>
        </div>
      </div>

      {/* View Switcher Tabs (Strict Nordic Matte) */}
      <div className="flex items-center gap-2 border-b-2 border-pewter pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('WEEKLY')}
          className={`tactile-btn px-4 py-2 text-xs gap-2 ${
            activeTab === 'WEEKLY'
              ? 'bg-book-amber text-white font-black'
              : 'bg-cotton text-charcoal hover:border-charcoal'
          }`}
        >
          <Calendar className="h-4 w-4" />
          <span>7-Day Weekly Scheduler & Deadlines</span>
        </button>

        <button
          onClick={() => setActiveTab('MASTERY_PATH')}
          className={`tactile-btn px-4 py-2 text-xs gap-2 ${
            activeTab === 'MASTERY_PATH'
              ? 'bg-book-sage text-white font-black'
              : 'bg-cotton text-charcoal hover:border-charcoal'
          }`}
        >
          <Zap className="h-4 w-4" />
          <span>Beginner to Master Skill Tree</span>
        </button>

        <button
          onClick={() => setActiveTab('DAY_FOCUS')}
          className={`tactile-btn px-4 py-2 text-xs gap-2 ${
            activeTab === 'DAY_FOCUS'
              ? 'bg-book-clay text-white font-black'
              : 'bg-cotton text-charcoal hover:border-charcoal'
          }`}
        >
          <Youtube className="h-4 w-4" />
          <span>Day-by-Day Focus & YouTube Hub</span>
        </button>
      </div>

      {/* TAB 1: 7-DAY WEEKLY SCHEDULER & DEADLINES */}
      {activeTab === 'WEEKLY' && (
        <WeeklyScheduleAndHistory
          onOpenNotes={handleOpenNotes}
          onOpenQuiz={handleOpenQuiz}
        />
      )}

      {/* TAB 2: BEGINNER TO MASTER PATH */}
      {activeTab === 'MASTERY_PATH' && (
        <BeginnerToMasterPath
          chapterTitle={activeDayData.chapterTitle}
          subject={activeSubject}
          onOpenNotes={handleOpenNotes}
          onRelearn={(ch) => {
            setActiveTab('WEEKLY');
          }}
        />
      )}

      {/* TAB 3: DAY-BY-DAY FOCUS & YOUTUBE HUB */}
      {activeTab === 'DAY_FOCUS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Scheduled Day Selector */}
          <div className="space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-charcoal flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-book-amber" />
              <span>Select Scheduled Day</span>
            </h2>

            <div className="space-y-2.5">
              {roadmapDays.map((day) => {
                const isSelected = currentDay === day.dayNumber;
                return (
                  <div
                    key={day.dayNumber}
                    onClick={() => setCurrentDay(day.dayNumber)}
                    className={`storybook-card p-3.5 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-book-amber ring-2 ring-book-amber bg-cotton shadow-tactile'
                        : 'hover:border-pewter bg-pebble/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 border-charcoal text-xs font-black ${
                            day.isCompleted
                              ? 'bg-book-sage text-white'
                              : 'bg-cotton text-charcoal'
                          }`}
                        >
                          {day.dayNumber}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-charcoal leading-tight">
                            {day.chapterTitle}
                          </div>
                          <div className="text-[11px] text-charcoal-muted">
                            {day.microTopics.length} micro-topics
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggle(day.dayNumber);
                        }}
                        className={`tactile-btn h-7 w-7 rounded-lg text-xs ${
                          day.isCompleted
                            ? 'bg-book-sage text-white'
                            : 'bg-cotton text-charcoal'
                        }`}
                        aria-label="Toggle completion"
                      >
                        {day.isCompleted ? <CheckCircle className="h-4 w-4" /> : null}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 2 Columns: Active Day Lesson & YouTube Hub */}
          <div className="lg:col-span-2 space-y-5">
            <StorybookCard className="p-6">
              <div className="flex items-center justify-between border-b-2 border-pewter pb-4 mb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-book-amber">
                    Day {activeDayData.dayNumber} Focus
                  </span>
                  <h2 className="text-xl font-extrabold text-charcoal">
                    {activeDayData.chapterTitle}
                  </h2>
                  <p className="text-xs text-charcoal-muted mt-0.5">
                    {activeDayData.unitTitle}
                  </p>
                </div>

                <button
                  onClick={() => handleToggle(activeDayData.dayNumber)}
                  className={`tactile-btn px-4 py-2 text-xs text-white ${
                    activeDayData.isCompleted ? 'bg-book-sage' : 'bg-book-amber'
                  }`}
                >
                  {activeDayData.isCompleted ? 'Completed' : 'Mark Day Completed'}
                </button>
              </div>

              {/* Micro Topics List */}
              <div className="space-y-3 mb-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-charcoal-muted">
                  Micro-Topics for Today:
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeDayData.microTopics.map((topic, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 rounded-xl border-2 border-pewter bg-alabaster p-3 text-xs font-semibold text-charcoal"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-charcoal bg-cotton text-[10px] font-bold">
                        {i + 1}
                      </span>
                      <span>{topic}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Learning Objectives */}
              <div className="rounded-xl border-2 border-pewter bg-pebble/50 p-4 mb-6">
                <h3 className="text-xs font-bold text-charcoal mb-2 flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-book-amber" />
                  <span>Official Board Objectives</span>
                </h3>
                <ul className="space-y-1.5 text-xs text-charcoal-muted list-disc list-inside">
                  {activeDayData.learningObjectives.map((obj, i) => (
                    <li key={i} className="leading-relaxed">
                      {obj}
                    </li>
                  ))}
                </ul>
              </div>

              {/* YouTube Tutorial Integration Deck */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-charcoal flex items-center gap-1.5">
                    <Youtube className="h-4 w-4 text-book-clay" />
                    <span>Curated Board Tutorials</span>
                  </h3>
                  <span className="text-[11px] text-charcoal-muted">
                    Vetted for {boardCategory} syllabus
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeDayData.youtubeVideos.map((video, idx) => (
                    <div
                      key={idx}
                      className="overflow-hidden rounded-xl border-2 border-charcoal bg-cotton shadow-tactile-sm"
                    >
                      <div className="relative aspect-video w-full bg-charcoal">
                        <iframe
                          src={`https://www.youtube.com/embed/${video.videoId}`}
                          title={video.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-full w-full border-0"
                        />
                      </div>
                      <div className="p-3">
                        <div className="text-xs font-bold text-charcoal line-clamp-1">
                          {video.title}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-charcoal-muted mt-1">
                          <span>{video.channelTitle}</span>
                          <span className="rounded bg-pebble px-1.5 py-0.5 font-semibold text-charcoal">
                            {video.language}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </StorybookCard>
          </div>
        </div>
      )}
    </div>
  );
};

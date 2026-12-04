'use client';

import React, { useState } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import {
  MASTERY_LEVELS_META,
  MasteryLevelMeta,
  memoryEngine,
} from '@/services/studyBuddyMemoryEngine';
import {
  CheckCircle,
  Lock,
  Sparkles,
  ArrowRight,
  BookOpen,
  Award,
  Zap,
  HelpCircle,
  RotateCcw,
  X,
  ChevronRight,
  Clock,
  Star,
} from 'lucide-react';

interface BeginnerToMasterPathProps {
  chapterTitle: string;
  subject: string;
  onOpenNotes?: (chapterTitle: string) => void;
  onRelearn?: (chapterTitle: string) => void;
}

export const BeginnerToMasterPath: React.FC<BeginnerToMasterPathProps> = ({
  chapterTitle,
  subject,
  onOpenNotes,
  onRelearn,
}) => {
  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();
  const memoryGraph = memoryEngine.getMemoryGraph();
  const masteryKey = `${subject}_${chapterTitle}`;
  const currentActiveLevel = memoryGraph.activeMasteryLevels[masteryKey] || 2; // Default to Level 2 Apprentice

  const [inspectingLevel, setInspectingLevel] = useState<MasteryLevelMeta | null>(null);
  const [fastTrackActive, setFastTrackActive] = useState(false);
  const [fastTrackAnswer, setFastTrackAnswer] = useState<number | null>(null);
  const [fastTrackPassed, setFastTrackPassed] = useState<boolean | null>(null);

  const handleNodeClick = (lvlMeta: MasteryLevelMeta) => {
    setInspectingLevel(lvlMeta);
    setFastTrackActive(false);
    setFastTrackAnswer(null);
    setFastTrackPassed(null);

    if (lvlMeta.level === currentActiveLevel) {
      setRobotEmotion('talking');
      setRobotSpeech(
        `You are currently conquering ${lvlMeta.title}! Complete today's target sprint to unlock Level ${Math.min(5, lvlMeta.level + 1)}.`
      );
    } else if (lvlMeta.level < currentActiveLevel) {
      setRobotEmotion('celebrating');
      setRobotSpeech(
        `You have already mastered ${lvlMeta.title}! You can re-learn or review anytime with fresh practice.`
      );
    } else {
      setRobotEmotion('curious');
      setRobotSpeech(
        `Previewing ${lvlMeta.title}. You can take the Fast-Track Diagnostic Quiz to unlock it early!`
      );
    }
  };

  const handleFastTrackSubmit = () => {
    if (fastTrackAnswer === 0) {
      setFastTrackPassed(true);
      setRobotEmotion('celebrating');
      setRobotSpeech(
        'Diagnostic Quiz Passed with 100%! Level successfully fast-tracked and unlocked.'
      );
      if (inspectingLevel) {
        memoryEngine.updateStudentProfile({
          activeMasteryLevels: {
            ...memoryGraph.activeMasteryLevels,
            [masteryKey]: Math.max(currentActiveLevel, inspectingLevel.level),
          },
        });
      }
    } else {
      setFastTrackPassed(false);
      setRobotEmotion('thinking');
      setRobotSpeech(
        'Good try! Continue with standard sequence or re-read foundational notes to strengthen concepts.'
      );
    }
  };

  return (
    <div className="storybook-card p-5 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-pewter pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-charcoal bg-book-sage px-2 py-0.5 text-[10px] font-black uppercase text-white">
              Skill Tree
            </span>
            <span className="text-xs font-bold text-charcoal-muted">
              Sequential Mastery Framework
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-charcoal mt-1">
            Beginner to Grand Master Path
          </h2>
          <p className="text-xs text-charcoal-muted">
            {subject} • {chapterTitle} (Currently at Level {currentActiveLevel})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-xl border-2 border-charcoal bg-cotton px-3 py-1.5 text-xs font-bold text-charcoal flex items-center gap-1.5">
            <Award className="h-4 w-4 text-book-amber" />
            <span>Mastery: Level {currentActiveLevel} of 5</span>
          </span>
        </div>
      </div>

      {/* 5-Level Winding Progression Nodes (Horizontal on Desktop, Stack on Mobile) */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 relative">
        {MASTERY_LEVELS_META.map((lvl) => {
          const isCompleted = lvl.level < currentActiveLevel;
          const isCurrent = lvl.level === currentActiveLevel;
          const isFuture = lvl.level > currentActiveLevel;

          let cardBorder = 'border-pewter';
          let cardBg = 'bg-pebble/40';
          let badgeColor = lvl.color;

          if (isCompleted) {
            cardBorder = 'border-book-sage';
            cardBg = 'bg-cotton';
          } else if (isCurrent) {
            cardBorder = 'border-book-amber ring-2 ring-book-amber';
            cardBg = 'bg-cotton shadow-tactile-sm';
          }

          return (
            <div
              key={lvl.level}
              onClick={() => handleNodeClick(lvl)}
              className={`storybook-sheet p-4 cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between ${cardBorder} ${cardBg}`}
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-2">
                  <span
                    className="rounded-md px-2 py-0.5 text-[10px] font-black text-white"
                    style={{ backgroundColor: badgeColor }}
                  >
                    {lvl.badge}
                  </span>

                  {isCompleted && (
                    <div className="flex items-center gap-0.5 text-book-amber">
                      <Star className="h-3 w-3 fill-current" />
                      <Star className="h-3 w-3 fill-current" />
                      <Star className="h-3 w-3 fill-current" />
                    </div>
                  )}

                  {isCurrent && (
                    <span className="flex h-2.5 w-2.5 rounded-full bg-book-amber animate-pulse" />
                  )}

                  {isFuture && <Lock className="h-3.5 w-3.5 text-charcoal-muted" />}
                </div>

                <div className="text-xs font-extrabold text-charcoal leading-snug">
                  {lvl.title.split('(')[0]}
                </div>
                <div className="text-[10px] text-charcoal-muted mt-1 line-clamp-2">
                  {lvl.description}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-pewter flex items-center justify-between text-[10px] font-bold">
                <span className="text-charcoal-muted">{lvl.questionType} Sprint</span>
                <span
                  className={
                    isCompleted
                      ? 'text-book-sage font-black'
                      : isCurrent
                      ? 'text-book-amber font-black'
                      : 'text-charcoal-muted'
                  }
                >
                  {isCompleted ? 'Mastered' : isCurrent ? 'Active Now' : 'Future'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Action Footer for Active Level */}
      <div className="rounded-xl border-2 border-pewter bg-alabaster p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-charcoal bg-cotton">
            <Zap className="h-5 w-5 text-book-amber" />
          </div>
          <div>
            <div className="text-xs font-bold text-charcoal">
              Next Gate: {MASTERY_LEVELS_META[currentActiveLevel - 1]?.gateRequirement}
            </div>
            <div className="text-[11px] text-charcoal-muted">
              Advance to Level {Math.min(5, currentActiveLevel + 1)} by finishing today&apos;s target quiz.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onRelearn && (
            <button
              onClick={() => onRelearn(chapterTitle)}
              className="tactile-btn bg-cotton px-3 py-1.5 text-xs text-charcoal gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5 text-book-clay" />
              <span>Re-Learn Section ↺</span>
            </button>
          )}

          {onOpenNotes && (
            <button
              onClick={() => onOpenNotes(chapterTitle)}
              className="tactile-btn bg-book-sage px-3 py-1.5 text-xs text-white gap-1.5"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Read Notes</span>
            </button>
          )}
        </div>
      </div>

      {/* Inspect Any Level Modal Drawer */}
      {inspectingLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border-2 border-charcoal bg-cotton p-6 shadow-tactile animate-scale-in space-y-4">
            <div className="flex items-center justify-between border-b-2 border-pewter pb-3">
              <div className="flex items-center gap-2">
                <span
                  className="rounded px-2.5 py-0.5 text-xs font-black text-white"
                  style={{ backgroundColor: inspectingLevel.color }}
                >
                  {inspectingLevel.badge}
                </span>
                <h3 className="text-sm font-extrabold text-charcoal">
                  {inspectingLevel.title}
                </h3>
              </div>

              <button
                onClick={() => setInspectingLevel(null)}
                className="tactile-btn h-7 w-7 rounded-lg text-xs"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-charcoal">
              <div className="rounded-xl border border-pewter bg-alabaster p-3.5 space-y-1">
                <div className="font-bold text-charcoal">Curriculum Focus:</div>
                <div className="text-charcoal-muted leading-relaxed">
                  {inspectingLevel.description}
                </div>
              </div>

              <div className="rounded-xl border border-pewter bg-pebble/50 p-3.5 space-y-1">
                <div className="font-bold text-charcoal">Mastery Gate to Advance:</div>
                <div className="text-charcoal-muted">
                  {inspectingLevel.gateRequirement}
                </div>
              </div>

              {/* Fast-Track Diagnostic Quiz Section */}
              {inspectingLevel.level > currentActiveLevel && (
                <div className="rounded-xl border-2 border-book-amber bg-pebble/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-charcoal flex items-center gap-1.5">
                      <Zap className="h-4 w-4 text-book-amber" />
                      <span>Fast-Track Diagnostic Quiz</span>
                    </span>
                    <span className="text-[10px] text-charcoal-muted">Unlock Early</span>
                  </div>

                  {!fastTrackActive ? (
                    <button
                      onClick={() => setFastTrackActive(true)}
                      className="tactile-btn w-full bg-book-amber py-2 text-xs text-white"
                    >
                      Take Diagnostic Question to Jump Ahead
                    </button>
                  ) : (
                    <div className="space-y-3 pt-2">
                      <div className="text-xs font-semibold text-charcoal">
                        <strong>Q:</strong> Which fundamental law establishes that total outward
                        electric flux equals enclosed charge divided by permittivity $\varepsilon_0$?
                      </div>

                      <div className="space-y-1.5">
                        {["Gauss's Law", "Coulomb's Law", "Faraday's Law", "Ampere's Law"].map(
                          (opt, idx) => (
                            <button
                              key={idx}
                              onClick={() => setFastTrackAnswer(idx)}
                              className={`w-full text-left p-2.5 rounded-lg border text-xs font-medium transition-all ${
                                fastTrackAnswer === idx
                                  ? 'border-charcoal bg-cotton font-bold shadow-tactile-sm'
                                  : 'border-pewter bg-alabaster hover:border-charcoal'
                              }`}
                            >
                              {opt}
                            </button>
                          )
                        )}
                      </div>

                      <button
                        onClick={handleFastTrackSubmit}
                        disabled={fastTrackAnswer === null}
                        className="tactile-btn w-full bg-book-sage py-2 text-xs text-white"
                      >
                        Submit Diagnostic Answer
                      </button>

                      {fastTrackPassed === true && (
                        <div className="rounded-lg bg-book-sage/20 border border-book-sage p-2 text-xs font-bold text-book-sage text-center">
                          Diagnostic Passed! Level unlocked successfully.
                        </div>
                      )}

                      {fastTrackPassed === false && (
                        <div className="rounded-lg bg-book-clay/20 border border-book-clay p-2 text-xs font-bold text-book-clay text-center">
                          Incorrect. Standard curriculum sequence recommended.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-pewter">
              {onOpenNotes && (
                <button
                  onClick={() => {
                    setInspectingLevel(null);
                    onOpenNotes(chapterTitle);
                  }}
                  className="tactile-btn bg-book-harbor px-4 py-2 text-xs text-white"
                >
                  Preview Notes for this Level
                </button>
              )}
              <button
                onClick={() => setInspectingLevel(null)}
                className="tactile-btn bg-cotton px-4 py-2 text-xs text-charcoal"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

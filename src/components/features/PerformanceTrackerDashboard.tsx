'use client';

import React, { useState, useEffect } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookCard } from '@/components/ui/StorybookCard';
import {
  PerformanceAnalyticsSummary,
  TopicMasterySignal,
  TopicClassification,
} from '@/services/performanceTrackerService';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import {
  TrendingUp,
  Target,
  Clock,
  Sparkles,
  RotateCcw,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Trash2,
  Play,
  Award,
  Layers,
  ChevronRight,
} from 'lucide-react';

interface PerformanceTrackerDashboardProps {
  onPracticeTopic?: (topic: string, subject: string) => void;
}

export const PerformanceTrackerDashboard: React.FC<PerformanceTrackerDashboardProps> = ({
  onPracticeTopic,
}) => {
  const { activeSubject, selectedState, boardCategory, classGrade } = useStudyStore();
  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  const [analytics, setAnalytics] = useState<PerformanceAnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filterClassification, setFilterClassification] = useState<TopicClassification | 'ALL'>('ALL');
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const fetchAnalytics = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/performance/analytics');
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setAnalytics(json.data);
        }
      }
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleResetHistory = async () => {
    if (!window.confirm('Are you sure you want to delete and reset your quiz performance history? This cannot be undone.')) {
      return;
    }
    setIsResetting(true);
    try {
      const res = await fetch('/api/performance/reset', { method: 'POST' });
      if (res.ok) {
        setActionNotice('Performance history deleted and reset.');
        setRobotEmotion('curious');
        setRobotSpeech('Performance records have been safely cleared.');
        fetchAnalytics();
        setTimeout(() => setActionNotice(null), 3500);
      }
    } catch {
      // Offline
    } finally {
      setIsResetting(false);
    }
  };

  const handleLaunchPractice = (topic: string, subject: string) => {
    setRobotEmotion('celebrating');
    setRobotSpeech(`Launching targeted adaptive practice for ${topic}.`);
    if (onPracticeTopic) {
      onPracticeTopic(topic, subject);
    } else {
      setActionNotice(`Focused practice started for ${topic}. Switching to assessment mode.`);
      setTimeout(() => setActionNotice(null), 3000);
    }
  };

  // Combine topics for filtering
  const allTopics: TopicMasterySignal[] = [
    ...(analytics?.classifiedTopics.needsPractice || []),
    ...(analytics?.classifiedTopics.improving || []),
    ...(analytics?.classifiedTopics.strongForNow || []),
    ...(analytics?.classifiedTopics.notEnoughData || []),
  ];

  const filteredTopics = allTopics.filter((t) => {
    if (filterClassification === 'ALL') return true;
    return t.classification === filterClassification;
  });

  const getClassificationBadge = (classification: TopicClassification) => {
    switch (classification) {
      case 'NEEDS_PRACTICE':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 border border-rose-300">
            <AlertCircle className="h-3 w-3" />
            Needs practice
          </span>
        );
      case 'IMPROVING':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-300">
            <TrendingUp className="h-3 w-3" />
            Improving
          </span>
        );
      case 'STRONG_FOR_NOW':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="h-3 w-3" />
            Strong for now
          </span>
        );
      case 'NOT_ENOUGH_DATA':
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-stone px-2.5 py-0.5 text-[11px] font-bold text-charcoal-muted border border-pewter">
            <HelpCircle className="h-3 w-3" />
            Not enough data yet
          </span>
        );
    }
  };

  // Format chart data
  const chartData = (analytics?.scoreTrend || []).map((item, idx) => ({
    name: item.date || `Test ${idx + 1}`,
    score: item.score,
    quizType: item.quizType,
    subject: item.subject,
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 animate-fade-in">
      {/* Top Banner (Matte Forest Sage Clay #5B7B6D) */}
      <div className="rounded-2xl border-2 border-charcoal bg-book-sage p-6 text-white shadow-tactile">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block rounded-lg border-2 border-charcoal bg-cotton px-3 py-1 text-xs font-bold text-charcoal">
                Personalized Performance Tracker
              </span>
              <span className="text-xs text-cotton/90 font-medium">
                {selectedState} • {boardCategory} • {classGrade}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Adaptive Mastery & Progress Ledger
            </h1>
            <p className="text-xs sm:text-sm text-alabaster/90 mt-1">
              Real quiz and weekend test signals. Continuous revision recommendations without judgmental labeling.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleResetHistory}
              disabled={isResetting}
              className="tactile-btn bg-pebble border-2 border-charcoal px-3 py-1.5 text-xs font-bold text-charcoal gap-1.5 hover:bg-rose-100 hover:text-rose-800 transition-colors"
              title="Reset and delete private test history"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Reset History</span>
            </button>
          </div>
        </div>
      </div>

      {actionNotice && (
        <div className="rounded-xl border-2 border-book-sage bg-pebble p-3 text-xs font-bold text-book-sage flex items-center gap-2 shadow-tactile-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* KPI Bento Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="storybook-card p-4 bg-cotton">
          <div className="text-[11px] font-bold text-charcoal-muted uppercase tracking-wider flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5 text-book-clay" />
            <span>Overall Accuracy</span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
            {analytics?.overallAccuracyRate ?? 0}%
          </div>
          <div className="text-[10px] text-charcoal-muted mt-1">Across all question types</div>
        </div>

        <div className="storybook-card p-4 bg-cotton">
          <div className="text-[11px] font-bold text-charcoal-muted uppercase tracking-wider flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5 text-book-sage" />
            <span>Assessments Taken</span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
            {analytics?.totalQuizzesTaken ?? 0}
          </div>
          <div className="text-[10px] text-charcoal-muted mt-1">Daily quizzes & weekend tests</div>
        </div>

        <div className="storybook-card p-4 bg-cotton">
          <div className="text-[11px] font-bold text-charcoal-muted uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-book-amber" />
            <span>Questions Solved</span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
            {analytics?.totalQuestionsAnswered ?? 0}
          </div>
          <div className="text-[10px] text-charcoal-muted mt-1">1M, 2M, 4M, 8M tiers</div>
        </div>

        <div className="storybook-card p-4 bg-cotton">
          <div className="text-[11px] font-bold text-charcoal-muted uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            <span>Topics Calibrated</span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-charcoal mt-1">
            {allTopics.length}
          </div>
          <div className="text-[10px] text-charcoal-muted mt-1">
            {analytics?.classifiedTopics.strongForNow.length || 0} strong •{' '}
            {analytics?.classifiedTopics.needsPractice.length || 0} need practice
          </div>
        </div>
      </div>

      {/* Score Trend & Revision Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Score Trend Chart */}
        <div className="lg:col-span-2 space-y-4">
          <StorybookCard className="p-6 space-y-4 bg-cotton">
            <div className="flex items-center justify-between border-b-2 border-pewter pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-charcoal flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-book-clay" />
                  <span>Assessment Score Trend Over Time</span>
                </h2>
                <p className="text-[11px] text-charcoal-muted">
                  Tracking score percentages across daily quizzes and weekend tests
                </p>
              </div>
            </div>

            {chartData.length > 0 ? (
              <div className="h-64 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#D1D5DB" />
                    <XAxis dataKey="name" stroke="#4B5563" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#4B5563" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '2px solid #2B2A27',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 'bold',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#C9644A"
                      strokeWidth={3}
                      dot={{ fill: '#C9644A', strokeWidth: 2, r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-center text-charcoal-muted border border-dashed border-pewter rounded-xl">
                <HelpCircle className="h-8 w-8 mb-2 opacity-50" />
                <div className="text-xs font-bold">Not Enough Data Yet</div>
                <div className="text-[11px] max-w-xs mt-1">
                  Complete your first Daily Quiz or Weekend Test to begin tracking your score trajectory.
                </div>
              </div>
            )}
          </StorybookCard>
        </div>

        {/* Right: Revision Recommendations */}
        <div className="space-y-4">
          <StorybookCard className="p-5 space-y-3 bg-cotton h-full">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-charcoal flex items-center gap-1.5 border-b-2 border-pewter pb-2">
              <Sparkles className="h-4 w-4 text-book-amber" />
              <span>Recommended Next Steps</span>
            </h2>

            <div className="space-y-3">
              {(analytics?.revisionRecommendations || []).map((rec, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border-2 border-pewter bg-pebble/60 p-3.5 space-y-2 hover:border-charcoal transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-charcoal">{rec.topic}</span>
                    <span className="text-[10px] font-extrabold rounded bg-stone px-2 py-0.5 text-charcoal-muted">
                      {rec.subject}
                    </span>
                  </div>
                  <p className="text-[11px] text-charcoal-muted leading-relaxed">
                    {rec.reason}
                  </p>
                  <button
                    onClick={() => handleLaunchPractice(rec.topic, rec.subject)}
                    className="tactile-btn bg-book-clay w-full h-7 px-3 text-[11px] text-white gap-1 justify-center mt-1"
                  >
                    <Play className="h-3 w-3" />
                    <span>{rec.actionLabel}</span>
                  </button>
                </div>
              ))}
            </div>
          </StorybookCard>
        </div>
      </div>

      {/* Topic Mastery Ledger Table */}
      <StorybookCard className="p-6 space-y-4 bg-cotton">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-pewter pb-4">
          <div>
            <h2 className="text-base font-extrabold text-charcoal flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-book-sage" />
              <span>Topic Mastery Matrix</span>
            </h2>
            <p className="text-[11px] text-charcoal-muted">
              Classified using real submitted answers (Minimum 3 questions threshold required for statistical calibration)
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'NEEDS_PRACTICE', 'IMPROVING', 'STRONG_FOR_NOW', 'NOT_ENOUGH_DATA'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  onClick={() => setFilterClassification(cat)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all border ${
                    filterClassification === cat
                      ? 'bg-charcoal text-white border-charcoal'
                      : 'bg-stone text-charcoal border-pewter hover:border-charcoal'
                  }`}
                >
                  {cat === 'ALL'
                    ? 'All Topics'
                    : cat === 'NEEDS_PRACTICE'
                    ? 'Needs Practice'
                    : cat === 'IMPROVING'
                    ? 'Improving'
                    : cat === 'STRONG_FOR_NOW'
                    ? 'Strong'
                    : 'Uncalibrated'}
                </button>
              )
            )}
          </div>
        </div>

        {/* Table of Topics */}
        {filteredTopics.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-pewter text-[11px] font-extrabold uppercase text-charcoal-muted">
                  <th className="py-2.5 px-3">Topic & Chapter</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Accuracy</th>
                  <th className="py-2.5 px-3">Attempts</th>
                  <th className="py-2.5 px-3">Last Practiced</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pewter text-xs text-charcoal">
                {filteredTopics.map((item, idx) => (
                  <tr key={idx} className="hover:bg-pebble/40 transition-colors">
                    <td className="py-3 px-3">
                      <div className="font-bold text-charcoal">{item.topicName}</div>
                      <div className="text-[10px] text-charcoal-muted">
                        {item.chapterTitle} • {item.subject}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {getClassificationBadge(item.classification)}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold">
                      {item.classification === 'NOT_ENOUGH_DATA' ? '—' : `${item.accuracyRate}%`}
                    </td>
                    <td className="py-3 px-3 text-charcoal-muted">
                      {item.correctAnswers}/{item.totalQuestions} ({item.totalAttempts} tests)
                    </td>
                    <td className="py-3 px-3 text-charcoal-muted text-[11px]">
                      {item.daysSinceLastPractice === 0
                        ? 'Today'
                        : `${item.daysSinceLastPractice}d ago`}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => handleLaunchPractice(item.topicName, item.subject)}
                        className="tactile-btn bg-cotton border-2 border-charcoal h-7 px-2.5 text-[11px] text-charcoal gap-1 hover:bg-book-clay hover:text-white transition-colors"
                      >
                        <Play className="h-3 w-3" />
                        <span>Practice</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-charcoal-muted border border-dashed border-pewter rounded-xl">
            <HelpCircle className="h-6 w-6 mx-auto mb-1 opacity-50" />
            <div className="text-xs font-bold">No topics found in this category.</div>
            <div className="text-[11px] mt-1">
              Complete quizzes from the Assessment or Syllabus Explorer tab to populate topic mastery data.
            </div>
          </div>
        )}
      </StorybookCard>
    </div>
  );
};

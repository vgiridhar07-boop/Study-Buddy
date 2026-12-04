import { MarkTier } from '@/types/database.types';

/**
 * Personalized Performance Tracker Service (Addendum Core)
 * Tracks:
 * - Overall score trends and accuracy by subject, chapter, topic, and question type
 * - Incorrect, skipped answers, time taken, and repeated mistakes
 * - Classifies topics into: 'NEEDS_PRACTICE' | 'IMPROVING' | 'STRONG_FOR_NOW' | 'NOT_ENOUGH_DATA'
 * - Adaptive quiz generator prioritizing weak topics and spaced revision
 * - Non-judgmental revision recommendations
 * - History reset and delete controls
 */

export type TopicClassification = 'NEEDS_PRACTICE' | 'IMPROVING' | 'STRONG_FOR_NOW' | 'NOT_ENOUGH_DATA';

export interface StudentQuizAttemptRecord {
  id: string;
  userId: string;
  quizType: 'DAILY' | 'WEEKEND' | 'ADAPTIVE_PRACTICE' | 'TOPIC_FOCUSED';
  subject: string;
  chapterTitle: string;
  topicsCovered: string[];
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  scoredMarks: number;
  totalMarks: number;
  percentage: number;
  timeSpentSeconds: number;
  dateISO: string;
  questionResponses: Array<{
    questionId: string;
    topic: string;
    type: string;
    tier: number;
    isCorrect: boolean;
    timeTakenSeconds?: number;
    userSelected?: number;
    correctOptionIndex?: number;
  }>;
}

export interface TopicMasterySignal {
  subject: string;
  chapterTitle: string;
  topicName: string;
  totalAttempts: number;
  totalQuestions: number;
  correctAnswers: number;
  accuracyRate: number;
  classification: TopicClassification;
  lastPracticedAt: string;
  daysSinceLastPractice: number;
  avgTimePerQuestionSeconds: number;
  recommendedAction: string;
}

export interface PerformanceAnalyticsSummary {
  overallAccuracyRate: number;
  totalQuizzesTaken: number;
  totalQuestionsAnswered: number;
  scoreTrend: Array<{ date: string; score: number; quizType: string; subject: string }>;
  accuracyBySubject: Record<string, { totalQuestions: number; accuracy: number }>;
  accuracyByQuestionType: Record<string, { totalQuestions: number; accuracy: number }>;
  classifiedTopics: {
    needsPractice: TopicMasterySignal[];
    improving: TopicMasterySignal[];
    strongForNow: TopicMasterySignal[];
    notEnoughData: TopicMasterySignal[];
  };
  revisionRecommendations: Array<{
    topic: string;
    chapter: string;
    subject: string;
    reason: string;
    actionLabel: string;
  }>;
}

// In-memory attempts ledger
const studentAttemptsLedger: StudentQuizAttemptRecord[] = [];

export class PerformanceTrackerService {
  /**
   * Records a completed quiz or weekend-test attempt.
   */
  public static recordAttempt(record: Omit<StudentQuizAttemptRecord, 'id' | 'dateISO'>): StudentQuizAttemptRecord {
    const fullRecord: StudentQuizAttemptRecord = {
      ...record,
      id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      dateISO: new Date().toISOString(),
    };
    studentAttemptsLedger.push(fullRecord);
    return fullRecord;
  }

  /**
   * Retrieves all attempts for a given student.
   */
  public static getStudentAttempts(userId: string): StudentQuizAttemptRecord[] {
    return studentAttemptsLedger.filter((att) => att.userId === userId || userId === 'anonymous_guest');
  }

  /**
   * Computes comprehensive analytics and topic classifications.
   */
  public static computeAnalytics(userId: string): PerformanceAnalyticsSummary {
    const attempts = this.getStudentAttempts(userId);

    if (attempts.length === 0) {
      return this.getEmptyAnalyticsSummary();
    }

    let totalQuestions = 0;
    let totalCorrect = 0;

    const scoreTrend: Array<{ date: string; score: number; quizType: string; subject: string }> = [];
    const subjectStats: Record<string, { correct: number; total: number }> = {};
    const typeStats: Record<string, { correct: number; total: number }> = {};
    const topicStats: Record<
      string,
      {
        subject: string;
        chapter: string;
        topic: string;
        attempts: number;
        correct: number;
        total: number;
        lastPracticed: string;
        totalTime: number;
      }
    > = {};

    attempts.forEach((att) => {
      scoreTrend.push({
        date: att.dateISO.split('T')[0],
        score: Math.round(att.percentage),
        quizType: att.quizType,
        subject: att.subject,
      });

      att.questionResponses.forEach((qr) => {
        totalQuestions++;
        if (qr.isCorrect) totalCorrect++;

        // Subject stats
        if (!subjectStats[att.subject]) {
          subjectStats[att.subject] = { correct: 0, total: 0 };
        }
        subjectStats[att.subject].total++;
        if (qr.isCorrect) subjectStats[att.subject].correct++;

        // Question Type stats
        const qType = qr.type || 'MCQ';
        if (!typeStats[qType]) {
          typeStats[qType] = { correct: 0, total: 0 };
        }
        typeStats[qType].total++;
        if (qr.isCorrect) typeStats[qType].correct++;

        // Topic stats
        const tKey = `${att.subject}:::${att.chapterTitle}:::${qr.topic}`;
        if (!topicStats[tKey]) {
          topicStats[tKey] = {
            subject: att.subject,
            chapter: att.chapterTitle,
            topic: qr.topic,
            attempts: 0,
            correct: 0,
            total: 0,
            lastPracticed: att.dateISO,
            totalTime: 0,
          };
        }
        topicStats[tKey].attempts++;
        topicStats[tKey].total++;
        if (qr.isCorrect) topicStats[tKey].correct++;
        topicStats[tKey].totalTime += qr.timeTakenSeconds || (att.timeSpentSeconds / att.totalQuestions || 20);
        if (new Date(att.dateISO) > new Date(topicStats[tKey].lastPracticed)) {
          topicStats[tKey].lastPracticed = att.dateISO;
        }
      });
    });

    const now = Date.now();
    const needsPractice: TopicMasterySignal[] = [];
    const improving: TopicMasterySignal[] = [];
    const strongForNow: TopicMasterySignal[] = [];
    const notEnoughData: TopicMasterySignal[] = [];

    Object.values(topicStats).forEach((item) => {
      const accuracy = item.total > 0 ? (item.correct / item.total) * 100 : 0;
      const daysSince = Math.max(0, Math.floor((now - new Date(item.lastPracticed).getTime()) / (1000 * 60 * 60 * 24)));
      const avgTime = item.total > 0 ? item.totalTime / item.total : 0;

      let classification: TopicClassification = 'NOT_ENOUGH_DATA';
      let action = 'Take 1-2 more practice quizzes to calibrate mastery.';

      // Threshold: at least 3 questions answered across attempts
      if (item.total < 3) {
        classification = 'NOT_ENOUGH_DATA';
      } else if (accuracy < 65) {
        classification = 'NEEDS_PRACTICE';
        action = `Review foundational textbook notes on ${item.topic} and solve 2M numericals.`;
      } else if (accuracy >= 85) {
        classification = 'STRONG_FOR_NOW';
        action = daysSince > 7 ? `Scheduled spaced revision: test retention.` : `Consistently strong! Solve 8M challenge problems.`;
      } else {
        classification = 'IMPROVING';
        action = `Good progress! Practice 4M descriptive questions to solidify understanding.`;
      }

      const signal: TopicMasterySignal = {
        subject: item.subject,
        chapterTitle: item.chapter,
        topicName: item.topic,
        totalAttempts: item.attempts,
        totalQuestions: item.total,
        correctAnswers: item.correct,
        accuracyRate: Math.round(accuracy),
        classification,
        lastPracticedAt: item.lastPracticed,
        daysSinceLastPractice: daysSince,
        avgTimePerQuestionSeconds: Math.round(avgTime),
        recommendedAction: action,
      };

      if (classification === 'NEEDS_PRACTICE') needsPractice.push(signal);
      else if (classification === 'IMPROVING') improving.push(signal);
      else if (classification === 'STRONG_FOR_NOW') strongForNow.push(signal);
      else notEnoughData.push(signal);
    });

    // Subject accuracy mapping
    const accuracyBySubject: Record<string, { totalQuestions: number; accuracy: number }> = {};
    Object.entries(subjectStats).forEach(([subj, data]) => {
      accuracyBySubject[subj] = {
        totalQuestions: data.total,
        accuracy: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
      };
    });

    // Question type accuracy mapping
    const accuracyByQuestionType: Record<string, { totalQuestions: number; accuracy: number }> = {};
    Object.entries(typeStats).forEach(([type, data]) => {
      accuracyByQuestionType[type] = {
        totalQuestions: data.total,
        accuracy: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
      };
    });

    // Recommendations prioritizing weak topics and spaced revision
    const revisionRecommendations: Array<{
      topic: string;
      chapter: string;
      subject: string;
      reason: string;
      actionLabel: string;
    }> = [];

    needsPractice.slice(0, 3).forEach((item) => {
      revisionRecommendations.push({
        topic: item.topicName,
        chapter: item.chapterTitle,
        subject: item.subject,
        reason: `Recent accuracy is ${item.accuracyRate}% on this topic (${item.correctAnswers}/${item.totalQuestions} correct).`,
        actionLabel: 'Practice Weak Topic',
      });
    });

    // Check for strong topics needing spaced revision (>7 days)
    strongForNow
      .filter((item) => item.daysSinceLastPractice > 5)
      .slice(0, 2)
      .forEach((item) => {
        revisionRecommendations.push({
          topic: item.topicName,
          chapter: item.chapterTitle,
          subject: item.subject,
          reason: `Strong mastery demonstrated, but last practiced ${item.daysSinceLastPractice} days ago. Quick retention check recommended.`,
          actionLabel: 'Retention Check',
        });
      });

    return {
      overallAccuracyRate: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
      totalQuizzesTaken: attempts.length,
      totalQuestionsAnswered: totalQuestions,
      scoreTrend,
      accuracyBySubject,
      accuracyByQuestionType,
      classifiedTopics: {
        needsPractice,
        improving,
        strongForNow,
        notEnoughData,
      },
      revisionRecommendations,
    };
  }

  /**
   * Reset or delete performance history for privacy compliance.
   */
  public static resetHistory(userId: string): boolean {
    const initialLen = studentAttemptsLedger.length;
    for (let i = studentAttemptsLedger.length - 1; i >= 0; i--) {
      if (studentAttemptsLedger[i].userId === userId || userId === 'anonymous_guest') {
        studentAttemptsLedger.splice(i, 1);
      }
    }
    return true;
  }

  /**
   * Generates adaptive topic distribution for daily quiz / weekend test.
   */
  public static getAdaptiveQuizTopicPlan(params: {
    userId: string;
    subject: string;
    targetQuestionCount: number;
  }): Array<{ topic: string; questionCount: number; reason: string }> {
    const analytics = this.computeAnalytics(params.userId);
    const plan: Array<{ topic: string; questionCount: number; reason: string }> = [];

    const weak = analytics.classifiedTopics.needsPractice.filter((t) => t.subject === params.subject);
    const spaced = analytics.classifiedTopics.strongForNow.filter((t) => t.subject === params.subject && t.daysSinceLastPractice > 5);
    const improving = analytics.classifiedTopics.improving.filter((t) => t.subject === params.subject);

    let remaining = params.targetQuestionCount;

    // 1. Weak topics get 50%
    if (weak.length > 0 && remaining > 0) {
      const weakShare = Math.min(Math.ceil(params.targetQuestionCount * 0.5), remaining);
      const perTopic = Math.max(1, Math.floor(weakShare / weak.length));
      weak.forEach((w) => {
        if (remaining > 0) {
          const count = Math.min(perTopic, remaining);
          plan.push({
            topic: w.topicName,
            questionCount: count,
            reason: `Targeted revision: previous accuracy is ${w.accuracyRate}%.`,
          });
          remaining -= count;
        }
      });
    }

    // 2. Spaced revision gets 25%
    if (spaced.length > 0 && remaining > 0) {
      const count = Math.min(Math.ceil(params.targetQuestionCount * 0.25), remaining);
      plan.push({
        topic: spaced[0].topicName,
        questionCount: count,
        reason: `Spaced revision: last practiced ${spaced[0].daysSinceLastPractice} days ago.`,
      });
      remaining -= count;
    }

    // 3. Improving / general syllabus topics get remaining
    if (remaining > 0) {
      const topTopic = improving[0]?.topicName || 'General Core Concept';
      plan.push({
        topic: topTopic,
        questionCount: remaining,
        reason: 'Consolidating knowledge on recently studied section.',
      });
    }

    return plan;
  }

  private static getEmptyAnalyticsSummary(): PerformanceAnalyticsSummary {
    return {
      overallAccuracyRate: 0,
      totalQuizzesTaken: 0,
      totalQuestionsAnswered: 0,
      scoreTrend: [],
      accuracyBySubject: {},
      accuracyByQuestionType: {},
      classifiedTopics: {
        needsPractice: [],
        improving: [],
        strongForNow: [],
        notEnoughData: [],
      },
      revisionRecommendations: [
        {
          topic: 'Initial Diagnostic',
          chapter: 'Syllabus Starting Point',
          subject: 'Core Subject',
          reason: 'Complete your first Daily Quiz or Weekend Test to begin tracking topic mastery.',
          actionLabel: 'Take First Quiz',
        },
      ],
    };
  }
}

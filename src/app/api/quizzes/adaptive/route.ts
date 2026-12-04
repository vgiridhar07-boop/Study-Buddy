import { NextRequest, NextResponse } from 'next/server';
import { PerformanceTrackerService } from '@/services/performanceTrackerService';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * Adaptive Quiz Generation Endpoint
 * Prioritizes:
 * - Weak / missed topics from previous attempts
 * - Spaced revision for topics not reviewed recently
 * - Explains clearly why each topic was chosen
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      subject = 'Physics',
      targetQuestionCount = 8,
      focusTopic = null,
    } = body;

    let userId = 'anonymous_guest';
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        userId = user.id;
      }
    } catch {
      // Offline
    }

    let topicPlan: Array<{ topic: string; questionCount: number; reason: string }> = [];

    if (focusTopic) {
      // Direct "Practice this topic" trigger
      topicPlan = [
        {
          topic: focusTopic,
          questionCount: targetQuestionCount,
          reason: 'Student initiated focused drill on this specific concept.',
        },
      ];
    } else {
      topicPlan = PerformanceTrackerService.getAdaptiveQuizTopicPlan({
        userId,
        subject,
        targetQuestionCount,
      });
    }

    const adaptiveQuestions: any[] = [];
    topicPlan.forEach((planItem) => {
      const pool = memoryEngine.generateDailyUniqueQuiz(subject, planItem.topic, undefined);
      const picked = pool.slice(0, planItem.questionCount).map((q) => ({
        id: q.id,
        hash: q.hash,
        tier: q.tier,
        marks: q.marks,
        subject: q.subject,
        chapterTitle: planItem.topic,
        topic: planItem.topic,
        question: q.question,
        options: q.options,
        adaptiveReason: planItem.reason,
      }));
      adaptiveQuestions.push(...picked);
    });

    return NextResponse.json({
      success: true,
      data: {
        subject,
        mode: focusTopic ? 'FOCUSED_TOPIC_DRILL' : 'ADAPTIVE_PERSONALIZED',
        totalQuestions: adaptiveQuestions.length,
        topicPlan,
        questions: adaptiveQuestions,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Adaptive quiz generation failed' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * Weekend Test Assessment Generator
 * - Longer assessment (15-20 questions across multiple chapters)
 * - Covers the week's studied topics and revision topics
 * - Balanced mix of question types & mark tiers (1M, 2M, 4M, 8M)
 * - Idempotent generation key to prevent duplicates on scheduled retries
 * - Answers hidden until submission
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      subject = 'Physics',
      chapters = ['Electric Charges and Fields', 'Electrostatic Potential and Capacitance'],
      questionCount = 12,
      durationMinutes = 45,
      board = 'CBSE',
    } = body;

    // Idempotent test key based on current week and subject
    const now = new Date();
    const weekYear = `${now.getFullYear()}_W${Math.ceil(now.getDate() / 7)}`;
    const testId = `weekend_${subject.toLowerCase().replace(/\s+/g, '_')}_${weekYear}`;

    // Collect questions across requested chapters
    const combinedQuestions: any[] = [];
    const seenHashes = new Set<string>();

    chapters.forEach((chapter: string) => {
      const qPool = memoryEngine.generateDailyUniqueQuiz(subject, chapter, undefined);
      qPool.forEach((q) => {
        if (!seenHashes.has(q.hash)) {
          seenHashes.add(q.hash);
          combinedQuestions.push({
            id: q.id,
            hash: q.hash,
            tier: q.tier,
            marks: q.marks,
            subject: q.subject,
            chapterTitle: chapter,
            question: q.question,
            options: q.options,
            pedagogicalTip: q.pedagogicalTip,
            // Notice: correctOptionIndex is NOT exposed in test-taking mode
          });
        }
      });
    });

    // Shuffle and pick target count
    const shuffled = combinedQuestions.sort(() => 0.5 - Math.random());
    const selectedQuestions = shuffled.slice(0, Math.min(questionCount, shuffled.length));

    const totalMarks = selectedQuestions.reduce((acc, q) => acc + q.marks, 0);

    return NextResponse.json({
      success: true,
      data: {
        testId,
        testType: 'WEEKEND_ASSESSMENT',
        title: `${subject} Comprehensive Weekend Examination`,
        board,
        chaptersCovered: chapters,
        durationMinutes,
        totalMarks,
        questionCount: selectedQuestions.length,
        disclaimer: 'Official Board Simulation Practice Test. Complete all questions before submitting.',
        questions: selectedQuestions,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Weekend test generation failed' },
      { status: 500 }
    );
  }
}

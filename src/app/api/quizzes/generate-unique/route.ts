import { NextRequest, NextResponse } from 'next/server';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      subject = 'Physics',
      chapterTitle = 'Electric Charges and Fields',
      tier = 'ALL',
      excludeHashes = [],
    } = body;

    if (Array.isArray(excludeHashes) && excludeHashes.length > 0) {
      memoryEngine.recordSeenQuestionHashes(excludeHashes);
    }

    const tierFilter = tier === 'ALL' ? undefined : (Number(tier) as 1 | 2 | 4 | 8);
    const questions = memoryEngine.generateDailyUniqueQuiz(subject, chapterTitle, tierFilter);

    return NextResponse.json({
      success: true,
      data: {
        subject,
        chapterTitle,
        tier,
        count: questions.length,
        questions,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Quiz generation failed' },
      { status: 500 }
    );
  }
}

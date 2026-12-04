import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';
import { MarkTier } from '@/types/database.types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      subject = 'Physics',
      chapterTitle = 'Electric Charges and Fields',
      tier = 'ALL',
    } = body;

    let seenHashes: string[] = [];

    // Query seenQuestionHashes from Supabase if logged in
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: ledger } = await supabase
          .from('ai_memory_ledger')
          .select('seen_question_hashes')
          .eq('user_id', user.id)
          .maybeSingle();

        if (ledger?.seen_question_hashes) {
          seenHashes = ledger.seen_question_hashes;
        }
      }
    } catch (err) {
      // Fallback to local memory engine
    }

    if (seenHashes.length === 0) {
      seenHashes = memoryEngine.getMemoryGraph().seenQuestionHashes;
    }

    // Generate non-repeating questions
    const tierFilter = tier === 'ALL' ? undefined : (Number(tier) as 1 | 2 | 4 | 8);
    const questions = memoryEngine.generateDailyUniqueQuiz(subject, chapterTitle, tierFilter);

    // Sanitize questions for client taking test (do not send correctOptionIndex before submit)
    const clientQuestions = questions.map((q) => ({
      id: q.id,
      hash: q.hash,
      tier: q.tier,
      marks: q.marks,
      subject: q.subject,
      chapterTitle: q.chapterTitle,
      question: q.question,
      options: q.options,
      pedagogicalTip: q.pedagogicalTip,
    }));

    return NextResponse.json({
      success: true,
      data: {
        subject,
        chapterTitle,
        tier,
        count: clientQuestions.length,
        questions: clientQuestions,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Daily quiz generation failed' },
      { status: 500 }
    );
  }
}

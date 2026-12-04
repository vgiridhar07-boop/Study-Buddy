import { NextRequest, NextResponse } from 'next/server';
import { AiNotesService } from '@/services/aiNotesService';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      subject = 'Physics',
      chapterTitle = 'Electric Charges and Fields',
      topic = 'Electric Dipole',
      board = 'CBSE',
      count = 5,
      difficulty = 'MEDIUM',
    } = body;

    const questionBank = await AiNotesService.generateQuestionBank({
      subject,
      chapterTitle,
      topic,
      board,
      count: Math.min(Number(count) || 5, 20),
      difficulty,
    });

    return NextResponse.json({
      success: true,
      data: {
        subject,
        chapterTitle,
        topic,
        board,
        count: questionBank.length,
        disclaimer: 'AI-generated practice questions. Labeled for revision and self-practice only.',
        questions: questionBank,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to generate question bank' },
      { status: 500 }
    );
  }
}

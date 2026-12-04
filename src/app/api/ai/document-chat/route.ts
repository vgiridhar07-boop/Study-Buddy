import { NextRequest, NextResponse } from 'next/server';
import { DocumentRAGService } from '@/services/documentRAGService';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { question = '', selectedDocIds = [] } = body;

    if (!question.trim()) {
      return NextResponse.json(
        { success: false, error: 'Question cannot be empty' },
        { status: 400 }
      );
    }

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

    const result = await DocumentRAGService.answerGroundedQuestion({
      userId,
      selectedDocIds: Array.isArray(selectedDocIds) ? selectedDocIds : [],
      question: question.trim(),
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Grounded document chat failed' },
      { status: 500 }
    );
  }
}

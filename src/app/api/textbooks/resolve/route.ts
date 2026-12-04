import { NextRequest, NextResponse } from 'next/server';
import { resolveOfficialTextbook } from '@/lib/textbooks/resolver';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const state = searchParams.get('state') || 'Andhra Pradesh';
    const board = searchParams.get('board') || searchParams.get('boardCategory') || 'CBSE';
    const classLevel = searchParams.get('classLevel') || searchParams.get('classGrade') || 'Class 10';
    const stream = searchParams.get('stream') || undefined;
    const subject = searchParams.get('subject') || 'Science';
    const chapterNumParam = searchParams.get('chapterNumber');
    const chapterNumber = chapterNumParam ? parseInt(chapterNumParam, 10) : undefined;
    const chapterTitle = searchParams.get('chapterTitle') || undefined;
    const medium = searchParams.get('medium') || 'English';

    const resolved = await resolveOfficialTextbook({
      state,
      board,
      classLevel,
      stream,
      subject,
      chapterNumber: Number.isFinite(chapterNumber) ? chapterNumber : undefined,
      chapterTitle,
      medium,
    });

    if (resolved.sourceStatus === 'unavailable') {
      return NextResponse.json(
        {
          success: false,
          ...resolved,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      ...resolved,
    });
  } catch (err: any) {
    console.error('[TextbooksResolve] Error:', err?.message || err);
    return NextResponse.json(
      {
        success: false,
        sourceStatus: 'unavailable',
        errorMessage: err?.message || 'Failed to resolve official textbook PDF.',
      },
      { status: 500 }
    );
  }
}

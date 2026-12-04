import { NextRequest, NextResponse } from 'next/server';
import { findVerifiedLessonVideos } from '@/lib/youtube/finder';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const board = searchParams.get('board') || 'CBSE';
    const state = searchParams.get('state') || 'Andhra Pradesh';
    const classLevel = searchParams.get('classLevel') || searchParams.get('classGrade') || 'Class 10';
    const stream = searchParams.get('stream') || undefined;
    const subject = searchParams.get('subject') || 'Science';
    const chapterTitle = searchParams.get('chapterTitle') || searchParams.get('topic') || subject;
    const topic = searchParams.get('topic') || undefined;
    const language = searchParams.get('language') || 'English';
    const skipCache = searchParams.get('skipCache') === '1';

    const result = await findVerifiedLessonVideos({
      board,
      state,
      classLevel,
      stream,
      subject,
      chapterTitle,
      topic,
      language,
      skipCache,
    });

    return NextResponse.json({
      success: true,
      count: result.videos.length,
      verificationMethod: result.verificationMethod,
      cached: result.cached,
      videos: result.videos,
    });
  } catch (err: any) {
    console.error('[VideosLessonAPI] Error:', err?.message || err);
    return NextResponse.json(
      {
        success: false,
        count: 0,
        videos: [],
        error: err?.message || 'Failed to discover and verify lesson videos.',
      },
      { status: 500 }
    );
  }
}

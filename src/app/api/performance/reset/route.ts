import { NextRequest, NextResponse } from 'next/server';
import { PerformanceTrackerService } from '@/services/performanceTrackerService';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// POST: Reset/Delete performance history for authenticated student
export async function POST(req: NextRequest) {
  try {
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

    const resetSuccess = PerformanceTrackerService.resetHistory(userId);

    // Also delete from Supabase if logged in
    if (userId !== 'anonymous_guest') {
      try {
        const supabase = createClient();
        await (supabase as any).from('quiz_attempts_extended').delete().eq('user_id', userId);
        await (supabase as any).from('student_topic_analytics').delete().eq('user_id', userId);
      } catch (dbErr) {
        console.warn('[PerformanceReset] Supabase delete note:', dbErr);
      }
    }

    return NextResponse.json({
      success: resetSuccess,
      message: 'Student performance history successfully deleted and reset.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to reset performance history' },
      { status: 500 }
    );
  }
}

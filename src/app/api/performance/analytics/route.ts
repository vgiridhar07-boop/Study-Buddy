import { NextRequest, NextResponse } from 'next/server';
import { PerformanceTrackerService } from '@/services/performanceTrackerService';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function GET() {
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
      // Offline fallback
    }

    const analytics = PerformanceTrackerService.computeAnalytics(userId);

    return NextResponse.json({
      success: true,
      data: analytics,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to retrieve performance analytics' },
      { status: 500 }
    );
  }
}

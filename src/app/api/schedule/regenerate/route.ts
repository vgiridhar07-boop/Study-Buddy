import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      subject = 'Physics',
      classGrade = 'Class 10',
      weekOffset = 0,
    } = body;

    // Generate rolling 7-day schedule with dedicated review slots
    const freshSchedule = memoryEngine.getWeeklySchedule(subject, classGrade, weekOffset);

    // Save to database if authenticated
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const mondayDate = freshSchedule[0]?.dateString || new Date().toISOString().split('T')[0];

        await supabase
          .from('weekly_schedules')
          .upsert(
            {
              user_id: user.id,
              week_number: weekOffset,
              week_start_date: mondayDate,
              schedule_data: freshSchedule as any,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,week_start_date' }
          );
      }
    } catch (dbErr) {
      console.warn('[ScheduleRegenerate] Database upsert skipped:', dbErr);
    }

    return NextResponse.json({
      success: true,
      message: '7-Day weekly schedule regenerated with adaptive review slots',
      data: {
        weekOffset,
        subject,
        schedule: freshSchedule,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Schedule regeneration failed' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const weekOffset = parseInt(url.searchParams.get('weekOffset') || '0', 10);
    const subject = url.searchParams.get('subject') || 'Physics';
    const classGrade = url.searchParams.get('classGrade') || 'Class 10';

    let scheduleData = null;

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        // Look up saved weekly schedule in database
        const { data: dbSchedule } = await supabase
          .from('weekly_schedules')
          .select('schedule_data')
          .eq('user_id', user.id)
          .eq('week_number', weekOffset)
          .maybeSingle();

        if (dbSchedule?.schedule_data && Array.isArray(dbSchedule.schedule_data)) {
          scheduleData = dbSchedule.schedule_data;
        }
      }
    } catch (err) {
      // Continue to memoryEngine
    }

    if (!scheduleData) {
      scheduleData = memoryEngine.getWeeklySchedule(subject, classGrade, weekOffset);
    }

    return NextResponse.json({
      success: true,
      data: {
        weekOffset,
        subject,
        classGrade,
        schedule: scheduleData,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Weekly schedule retrieval failed' },
      { status: 500 }
    );
  }
}

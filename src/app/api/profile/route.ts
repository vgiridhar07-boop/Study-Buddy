import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { OnboardingProfileSchema } from '@/types/curriculum.types';
import { logTelemetry } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);

    if (!authUser) {
      logTelemetry('ProfileAPI', 'WARN', 'Unauthorized profile upsert attempt: no active session');
      return NextResponse.json({ error: 'Unauthorized: Active student session required' }, { status: 401 });
    }

    const user = { id: authUser.id, email: authUser.email };
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    let supabase: any = null;

    if (supabaseUrl && !supabaseUrl.includes('dummy')) {
      try {
        supabase = createClient();
      } catch (err) {
        logTelemetry('ProfileAPI', 'WARN', 'Supabase client init note', {}, err);
      }
    }

    const json = await request.json();
    const validation = OnboardingProfileSchema.safeParse(json);

    if (!validation.success) {
      logTelemetry('ProfileAPI', 'WARN', 'Profile validation failed', { errors: validation.error.errors });
      return NextResponse.json(
        { error: 'Invalid profile data', details: validation.error.errors },
        { status: 400 }
      );
    }

    const {
      fullName,
      classGrade,
      board,
      state,
      targetSubjects,
      preferredLanguage,
      studyHorizonDays,
      academicYear,
      gradeOrInterYear,
      intermediateGroup,
      studyTrack,
      studentAge,
    } = validation.data;

    const profileData = {
      id: user.id,
      full_name: fullName,
      email: user.email ?? '',
      class_grade: classGrade,
      board,
      state,
      target_subjects: targetSubjects,
      preferred_language: preferredLanguage,
      study_horizon_days: studyHorizonDays,
      academic_year: academicYear,
      grade_or_inter_year: gradeOrInterYear || `Class ${classGrade}`,
      intermediate_group: intermediateGroup || 'MPC',
      study_track: studyTrack || 'BOARD_EXAM_TOPPER',
      student_age: studentAge || 16,
      onboarding_completed: true,
      updated_at: new Date().toISOString(),
    };

    if (supabase && supabaseUrl && !supabaseUrl.includes('dummy')) {
      const { data: updatedProfile, error: dbError } = await supabase
        .from('user_profiles')
        .upsert(profileData, { onConflict: 'id' })
        .select()
        .single();

      if (dbError) {
        logTelemetry('ProfileAPI', 'ERROR', 'Database upsert failed for profile', { userId: user.id }, dbError);
        return NextResponse.json(
          { error: 'Failed to persist student profile', details: dbError.message },
          { status: 500 }
        );
      }

      logTelemetry('ProfileAPI', 'INFO', 'Student profile persisted successfully to database', {
        userId: user.id,
        grade: classGrade,
        board,
      });

      return NextResponse.json({
        success: true,
        profile: updatedProfile,
      });
    }

    // Direct OAuth session profile response
    logTelemetry('ProfileAPI', 'INFO', 'Direct OAuth student profile validated successfully', {
      userId: user.id,
      grade: classGrade,
      board,
    });

    return NextResponse.json({
      success: true,
      profile: profileData,
    });
  } catch (err) {
    logTelemetry('ProfileAPI', 'ERROR', 'Unhandled error in profile upsert route', {}, err);
    return NextResponse.json(
      { error: 'Internal server error processing profile' },
      { status: 500 }
    );
  }
}

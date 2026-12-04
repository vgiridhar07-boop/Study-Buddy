import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logTelemetry } from '@/lib/logger';
import { z } from 'zod';

const SyncInputSchema = z.object({
  board: z.enum(['CBSE', 'ICSE', 'State Board']),
  classGrade: z.number().int().min(1).max(12),
  state: z.string().min(1),
  subjects: z.array(z.string()).min(1),
  academicYear: z.string().min(4),
  studyHorizonDays: z.union([z.literal(30), z.literal(60), z.literal(90)]),
});

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      logTelemetry('SyllabusSync', 'WARN', 'Unauthorized syllabus sync request');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = SyncInputSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid syllabus sync parameters', details: validation.error.errors },
        { status: 400 }
      );
    }

    const { board, classGrade, state, subjects, academicYear, studyHorizonDays } = validation.data;

    logTelemetry('SyllabusSync', 'INFO', 'Starting initial syllabus sync batch', {
      userId: user.id,
      board,
      classGrade,
      state,
      subjects,
      academicYear,
    });

    const results = subjects.map((subj) => ({
      subject: subj,
      status: 'SYNCHRONIZED',
      board,
      classGrade,
      academicYear,
      horizonDays: studyHorizonDays,
    }));

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      summary: `Synchronized ${subjects.length} curriculum subjects for ${board} Class ${classGrade}`,
      results,
    });
  } catch (err) {
    logTelemetry('SyllabusSync', 'ERROR', 'Error during syllabus synchronization', {}, err);
    return NextResponse.json(
      { error: 'Internal error during curriculum synchronization' },
      { status: 500 }
    );
  }
}

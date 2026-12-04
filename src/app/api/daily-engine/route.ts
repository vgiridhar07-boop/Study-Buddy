import { NextRequest, NextResponse } from 'next/server';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { subject = 'Physics', classGrade = 'Class 10', chapterTitle = 'Light: Reflection and Refraction' } = body;

    const dailyDeadlines = memoryEngine.computeDailyDeadlines(chapterTitle);
    const weeklySchedule = memoryEngine.getWeeklySchedule(subject, classGrade, 0);
    const uniqueQuiz = memoryEngine.generateDailyUniqueQuiz(subject, chapterTitle, 1);
    const memoryGraph = memoryEngine.getMemoryGraph();

    return NextResponse.json({
      success: true,
      data: {
        todayDate: new Date().toISOString().split('T')[0],
        dailyDeadlines,
        todayPlan: weeklySchedule.find((d) => d.isToday) || weeklySchedule[0],
        uniqueQuiz,
        memorySummary: {
          totalCompleted: memoryGraph.completedSections.length,
          weakConceptsCount: memoryGraph.weakConcepts.length,
          seenQuestionHashesCount: memoryGraph.seenQuestionHashes.length,
          seenAnswerAnglesCount: memoryGraph.seenAnswerAngles.length,
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Daily engine computation failed' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const subject = url.searchParams.get('subject') || 'Physics';
  const classGrade = url.searchParams.get('classGrade') || 'Class 10';
  const chapterTitle = url.searchParams.get('chapterTitle') || 'Real Numbers';

  const dailyDeadlines = memoryEngine.computeDailyDeadlines(chapterTitle);
  const weeklySchedule = memoryEngine.getWeeklySchedule(subject, classGrade, 0);

  return NextResponse.json({
    success: true,
    data: {
      todayDate: new Date().toISOString().split('T')[0],
      dailyDeadlines,
      weeklySchedule,
    },
  });
}

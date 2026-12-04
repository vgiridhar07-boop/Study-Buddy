import { NextRequest, NextResponse } from 'next/server';
import {
  MASTER_CURRICULUM_LESSONS,
  STATE_EDUCATION_DIRECTORY,
  getStructuredLessonNote,
} from '@/data/masterIndiaSyllabusAndNotes';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      state = 'Andhra Pradesh',
      boardCategory = 'State Board',
      classGrade = 'Class 10',
      subject = 'Physics',
      searchKeyword = '',
    } = body;

    const availableClasses = Object.keys(MASTER_CURRICULUM_LESSONS);
    const resolvedClass = MASTER_CURRICULUM_LESSONS[classGrade] ? classGrade : 'Class 10';
    const subjectsMap = MASTER_CURRICULUM_LESSONS[resolvedClass] || {};
    const availableSubjects = Object.keys(subjectsMap);

    let chapters = subjectsMap[subject] || [];
    if (chapters.length === 0 && availableSubjects.length > 0) {
      chapters = subjectsMap[availableSubjects[0]] || [];
    }

    if (searchKeyword.trim()) {
      const kw = searchKeyword.toLowerCase();
      chapters = chapters.filter(
        (c) =>
          c.title.toLowerCase().includes(kw) ||
          (c.unitTitle && c.unitTitle.toLowerCase().includes(kw)) ||
          c.subtopics.some((st: string) => st.toLowerCase().includes(kw))
      );
    }

    const stateEntry = STATE_EDUCATION_DIRECTORY[state] || null;

    return NextResponse.json({
      success: true,
      data: {
        state,
        boardCategory,
        classGrade: resolvedClass,
        subject,
        availableClasses,
        availableSubjects,
        stateEntry,
        chapterCount: chapters.length,
        chapters,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Catalog lookup failed' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const state = url.searchParams.get('state') || 'Andhra Pradesh';
  const classGrade = url.searchParams.get('classGrade') || 'Class 10';
  const subject = url.searchParams.get('subject') || 'Physics';

  const resolvedClass = MASTER_CURRICULUM_LESSONS[classGrade] ? classGrade : 'Class 10';
  const subjectsMap = MASTER_CURRICULUM_LESSONS[resolvedClass] || {};
  const chapters = subjectsMap[subject] || [];

  return NextResponse.json({
    success: true,
    data: {
      state,
      classGrade: resolvedClass,
      subject,
      availableSubjects: Object.keys(subjectsMap),
      chapters,
    },
  });
}

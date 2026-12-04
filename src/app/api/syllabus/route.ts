import { NextRequest, NextResponse } from 'next/server';
import {
  MASTER_CURRICULUM_LESSONS,
  STATE_EDUCATION_DIRECTORY,
  getStructuredLessonNote,
} from '@/data/masterIndiaSyllabusAndNotes';

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const state = url.searchParams.get('state') || 'Andhra Pradesh';
    const board = url.searchParams.get('board') || 'State Board';
    const classGrade = url.searchParams.get('classGrade') || 'Class 10';
    const subject = url.searchParams.get('subject') || 'Physics';
    const keyword = (url.searchParams.get('keyword') || '').toLowerCase().trim();

    const resolvedGrade = MASTER_CURRICULUM_LESSONS[classGrade] ? classGrade : 'Class 10';
    const subjectsMap = MASTER_CURRICULUM_LESSONS[resolvedGrade] || {};
    let chapters = subjectsMap[subject] || [];

    if (keyword) {
      chapters = chapters.filter(
        (c) =>
          c.title.toLowerCase().includes(keyword) ||
          (c.unitTitle && c.unitTitle.toLowerCase().includes(keyword)) ||
          (c.subtopics && c.subtopics.some((st) => st.toLowerCase().includes(keyword)))
      );
    }

    const stateMeta = STATE_EDUCATION_DIRECTORY[state] || null;
    const officialPdfUrl = `/api/textbooks/download?state=${encodeURIComponent(state)}&board=${encodeURIComponent(board)}&classGrade=${encodeURIComponent(classGrade)}&subject=${encodeURIComponent(subject)}`;

    // Build complete curriculum tree with structured notes preview
    const tree = chapters.map((ch, idx) => {
      const note = getStructuredLessonNote(state, board, resolvedGrade, subject, ch.title);
      return {
        chapterNumber: ch.lessonNumber || ch.chapterNumber || idx + 1,
        title: ch.title,
        unitTitle: ch.unitTitle || 'Core Units',
        subtopics: ch.subtopics || ch.subTopics || [],
        recommendedDays: ch.recommendedDays || 5,
        keyFormulas: note.keyFormulas || [],
        examPitfalls: note.examPitfalls,
        pyqSample: note.pyqSample,
        officialSources: note.officialSources,
        youtubeTutorial: {
          videoId: 'dQw4w9WgXcQ',
          title: `${ch.title} - Complete Board Masterclass`,
          channelTitle: `${board} Learning Network`,
        },
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        state,
        board,
        classGrade: resolvedGrade,
        subject,
        officialPdfUrl,
        stateEducationInfo: stateMeta,
        availableSubjects: Object.keys(subjectsMap),
        totalChapters: tree.length,
        curriculumTree: tree,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Syllabus retrieval failed' },
      { status: 500 }
    );
  }
}

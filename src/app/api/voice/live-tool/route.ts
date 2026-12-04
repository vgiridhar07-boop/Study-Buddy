import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { DocumentRAGService } from '@/services/documentRAGService';
import { PdfVaultService } from '@/services/pdfVaultService';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';
import { MASTER_CURRICULUM_LESSONS } from '@/data/masterIndiaSyllabusAndNotes';

export const runtime = 'nodejs';

const ToolCallSchema = z.object({
  toolName: z.enum([
    'GetStudentProfile',
    'SearchStudyMaterials',
    'RetrievePDFContent',
    'GetLearningProgress',
    'GenerateQuiz',
    'GetWeeklyLearningPlan',
  ]),
  args: z.record(z.any()).optional().default({}),
  context: z
    .object({
      state: z.string().optional(),
      boardCategory: z.string().optional(),
      classGrade: z.string().optional(),
      activeSubject: z.string().optional(),
      preferredLanguage: z.string().optional(),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = ToolCallSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid tool call payload', details: parsed.error.errors },
        { status: 400 }
      );
    }

    const { toolName, args, context } = parsed.data;
    const authUser = await getAuthUser(req);
    const userId = authUser?.id || 'anonymous_guest';
    const mem = memoryEngine.getMemoryGraph();

    switch (toolName) {
      case 'GetStudentProfile': {
        return NextResponse.json({
          success: true,
          result: {
            studentName: authUser?.name || mem.studentName,
            state: context?.state || mem.state,
            boardCategory: context?.boardCategory || mem.boardCategory,
            classGrade: context?.classGrade || mem.gradeOrInterYear,
            activeSubject: context?.activeSubject || 'Science',
            preferredLanguage: context?.preferredLanguage || 'English',
            studyTrack: mem.studyTrack || 'BOARD_EXAM_TOPPER',
          },
        });
      }

      case 'SearchStudyMaterials': {
        const query = String(args.query || '').trim().toLowerCase();
        const subjectFilter = args.subject ? String(args.subject).trim().toLowerCase() : '';

        const matchingLessons: Array<{
          classGrade: string;
          subject: string;
          title: string;
          subtopics: string[];
          summaryExcerpt: string;
        }> = [];

        for (const [gradeKey, subjectsMap] of Object.entries(MASTER_CURRICULUM_LESSONS)) {
          for (const [subjKey, lessons] of Object.entries(subjectsMap)) {
            if (subjectFilter && !subjKey.toLowerCase().includes(subjectFilter)) continue;
            for (const lesson of lessons) {
              const formulasText = (lesson.keyFormulas || []).join(' ');
              const haystack = `${lesson.title} ${lesson.unitTitle || ''} ${lesson.subtopics.join(' ')} ${formulasText}`.toLowerCase();
              if (!query || haystack.includes(query)) {
                matchingLessons.push({
                  classGrade: gradeKey,
                  subject: subjKey,
                  title: lesson.title,
                  subtopics: lesson.subtopics,
                  summaryExcerpt: `${lesson.unitTitle ? lesson.unitTitle + ': ' : ''}${lesson.subtopics.join(', ')}${formulasText ? ' | Formulas: ' + formulasText : ''}`,
                });
              }
            }
          }
        }
        const topLessons = matchingLessons.slice(0, 4);

        const vaultPdfs = PdfVaultService.listVaultPdfs(userId, {
          searchQuery: query || undefined,
          subject: args.subject ? String(args.subject) : undefined,
        })
          .slice(0, 4)
          .map((p) => ({
            title: p.title,
            board: p.board,
            classGrade: p.classGrade,
            subject: p.subject,
            authority: p.issuingAuthority,
          }));

        return NextResponse.json({
          success: true,
          result: {
            lessonsFound: topLessons.length,
            lessons: topLessons,
            vaultPdfsFound: vaultPdfs.length,
            vaultPdfs,
          },
        });
      }

      case 'RetrievePDFContent': {
        const query = String(args.query || '').trim().toLowerCase();
        const userDocs = DocumentRAGService.getUserDocuments(userId);

        if (userDocs.length === 0) {
          return NextResponse.json({
            success: true,
            result: {
              found: false,
              message:
                'No uploaded PDFs found for this student account. Ask the student to upload their PDF in the Resource Vault first.',
              excerpts: [],
            },
          });
        }

        const queryTerms = query.split(/\s+/).filter((w) => w.length > 2);
        const scoredChunks: Array<{
          fileName: string;
          pageNumber: number;
          text: string;
          score: number;
        }> = [];

        for (const doc of userDocs) {
          for (const chunk of doc.extractedChunks) {
            const lower = chunk.text.toLowerCase();
            const score = queryTerms.reduce((acc, term) => acc + (lower.includes(term) ? 1 : 0), 0);
            if (score > 0 || queryTerms.length === 0) {
              scoredChunks.push({
                fileName: doc.fileName,
                pageNumber: chunk.pageNumber,
                text: chunk.text.slice(0, 600),
                score,
              });
            }
          }
        }

        scoredChunks.sort((a, b) => b.score - a.score);
        const topExcerpts = scoredChunks.slice(0, 4);

        return NextResponse.json({
          success: true,
          result: {
            found: topExcerpts.length > 0,
            documentCount: userDocs.length,
            excerpts: topExcerpts,
            message:
              topExcerpts.length > 0
                ? 'Retrieved matching excerpts from the student uploaded PDFs.'
                : 'No matching section found in the uploaded PDFs for that query.',
          },
        });
      }

      case 'GetLearningProgress': {
        return NextResponse.json({
          success: true,
          result: {
            totalStudyMinutes: mem.totalStudyMinutes,
            completedChaptersCount: mem.completedSections.length,
            recentCompleted: mem.completedSections.slice(-5),
            weakConcepts: mem.weakConcepts,
            activeMasteryLevels: mem.activeMasteryLevels,
          },
        });
      }

      case 'GenerateQuiz': {
        const topic = String(args.topic || context?.activeSubject || 'Physics').trim();
        const subject = String(args.subject || context?.activeSubject || 'Physics').trim();
        const count = Math.max(1, Math.min(5, Number(args.count) || 3));

        const questions = memoryEngine.generateDailyUniqueQuiz(subject, topic, 'ALL').slice(0, count);
        return NextResponse.json({
          success: true,
          result: {
            topic,
            subject,
            questions: questions.map((q) => ({
              question: q.question,
              options: q.options,
              correctAnswer: q.options[q.correctOptionIndex],
              explanation: q.explanation,
            })),
          },
        });
      }

      case 'GetWeeklyLearningPlan': {
        const schedule = memoryEngine.getWeeklySchedule(
          context?.activeSubject || 'Physics',
          context?.classGrade || mem.gradeOrInterYear,
          0
        );
        return NextResponse.json({
          success: true,
          result: {
            days: schedule.map((d) => ({
              dayOfWeek: d.dayOfWeek,
              dateString: d.dateString,
              isToday: d.isToday,
              subject: d.subject,
              chapterTitle: d.chapterTitle,
              microTopics: d.microTopics,
              isCompleted: d.isCompleted,
            })),
          },
        });
      }
    }
  } catch (err: any) {
    console.error('[LiveTool] Execution error:', err?.message || err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Tool execution failed.' },
      { status: 500 }
    );
  }
}

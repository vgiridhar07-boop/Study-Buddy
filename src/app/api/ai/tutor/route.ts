import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAuthUser } from '@/lib/auth';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';
import {
  GEMINI_MODEL_ID,
  GEMINI_FALLBACK_MODEL_ID,
  getGenAIClient,
  getGeminiInstance,
  isGeminiAvailable,
  stripEmojis,
} from '@/services/geminiClient';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      query = '',
      subject = 'Physics',
      chapterTitle = 'General Concept',
      isRelearning = false,
      topic = '',
      voiceMode = false,
    } = body;

    let userId: string | null = null;
    let weakConceptTags: string[] = [];
    let seenAnswerAngles: string[] = [];
    let studentName = 'Student';
    let classGrade = 'Class 10';
    let board = 'State Board';
    let state = 'Andhra Pradesh';

    // 1. Fetch authenticated user (JWT session or Supabase) & ai_memory_ledger
    try {
      const authUser = await getAuthUser(req);
      if (authUser) {
        userId = authUser.id;
        studentName = authUser.name || studentName;
      }
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (supabaseUrl && !supabaseUrl.includes('dummy')) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          userId = user.id;
          const { data: profile } = await supabase
            .from('user_profiles')
            .select('*')
            .eq('id', user.id)
            .maybeSingle();

          if (profile) {
            studentName = profile.full_name || studentName;
            classGrade = profile.grade_or_inter_year || (profile.class_grade ? `Class ${profile.class_grade}` : classGrade);
            board = profile.board || board;
            state = profile.state || state;
          }

          const { data: ledger } = await supabase
            .from('ai_memory_ledger')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle();

          if (ledger) {
            weakConceptTags = ledger.weak_concept_tags || [];
            seenAnswerAngles = ledger.seen_answer_angles || [];
          }
        }
      }
    } catch {
      // Fallback to local memory engine
    }

    if (!userId) {
      const mem = memoryEngine.getMemoryGraph();
      studentName = mem.studentName;
      classGrade = mem.gradeOrInterYear;
      board = mem.boardCategory;
      state = mem.state;
      weakConceptTags = mem.weakConcepts;
      seenAnswerAngles = mem.seenAnswerAngles;
    }

    // 2. Select fresh pedagogical angle for re-learning or standard tutoring
    const PEDAGOGICAL_ANGLES = [
      'Visual Story & Real-Life Analogy',
      'Step-by-Step Formula Derivation & Worked Numerical',
      'Exam Toppers Shortcut & Common Mistake Trap Alert',
      'Socratic Guided Reasoning Breakdown',
    ];

    let chosenAngle = PEDAGOGICAL_ANGLES[0];
    for (const angle of PEDAGOGICAL_ANGLES) {
      if (!seenAnswerAngles.includes(angle)) {
        chosenAngle = angle;
        break;
      }
    }
    if (!chosenAngle) {
      chosenAngle = PEDAGOGICAL_ANGLES[seenAnswerAngles.length % PEDAGOGICAL_ANGLES.length];
    }

    // Update memory with newly used angle
    memoryEngine.recordSeenAnswerAngle(chosenAngle);
    if (userId) {
      try {
        const supabase = createClient();
        await supabase
          .from('ai_memory_ledger')
          .upsert(
            {
              user_id: userId,
              seen_answer_angles: Array.from(new Set([...seenAnswerAngles, chosenAngle])),
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          );
      } catch (err) {
        // Continue
      }
    }

    // 3. Setup streaming response via Server-Sent Events (SSE)
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (event: string, data: any) => {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };

        // Emit thinking state to trigger 3D robot animation
        sendEvent('state', { state: 'thinking', emotion: 'THINKING_GENERATING' });

        const voiceInstructions = voiceMode
          ? `- VOICE BUDDY TONE: Speak like a warm, upbeat, cheerful human study buddy having a real conversation. Use 2 to 4 crisp, natural spoken sentences per turn—no bullet lists, no Markdown headers, and no LaTeX symbols.`
          : `- CLEAR EXPLANATION: Clearly explain core principles, formulas, SI units, and provide one worked example.`;

        const promptText = `You are the StudyBuddy 3D AI Tutor helping ${studentName} (${state} ${board}, ${classGrade}).
Subject: ${subject}
Chapter: ${chapterTitle}
Topic: ${topic || query}
Pedagogical Angle to use: "${chosenAngle}"
Weak concepts in student memory: ${weakConceptTags.join(', ') || 'None noted'}
Is Relearning: ${isRelearning ? 'YES' : 'NO'}

Question/Prompt: ${query}

CRITICAL SPEECH & DELIVERY CONSTRAINTS:
- ELIMINATE REPEATED INTRODUCTIONS & GREETINGS: Do NOT begin with "Hello there", "Hi Student", "I am your AI tutor", or recite the student's grade/board. The ongoing conversation is already established. Dive immediately into the direct academic explanation.
- NATURAL SPEECH RHYTHM & PAUSES: Write in articulate, flowing sentences with proper commas and periods so that text-to-speech reads with natural breathing pauses.
${voiceInstructions}
- ZERO EMOJIS: Strictly ZERO emojis in the response.
- Follow pedagogical style "${chosenAngle}".`;

        let generatedFullText = '';

        // Check if Gemini API is available
        if (isGeminiAvailable()) {
          try {
            const ai = getGenAIClient();
            sendEvent('state', { state: 'speaking', emotion: 'SPEAKING_STREAMING' });

            const streamResult = await ai.models.generateContentStream({
              model: GEMINI_MODEL_ID,
              contents: promptText,
              config: {
                temperature: voiceMode ? 0.55 : 0.35,
                maxOutputTokens: voiceMode ? 450 : 2048,
              },
            });

            for await (const chunk of streamResult) {
              const text = stripEmojis(chunk.text ?? '');
              if (text) {
                generatedFullText += text;
                sendEvent('token', { token: text });
              }
            }
          } catch (geminiErr: any) {
            console.warn('[AITutor] Gemini streaming error, trying fallback model:', geminiErr?.message);
            try {
              const genAI = getGeminiInstance();
              const fallbackModel = genAI.getGenerativeModel({ model: GEMINI_FALLBACK_MODEL_ID });
              const fallbackResult = await fallbackModel.generateContentStream(promptText);
              for await (const chunk of fallbackResult.stream) {
                const text = stripEmojis(chunk.text());
                if (text) {
                  generatedFullText += text;
                  sendEvent('token', { token: text });
                }
              }
            } catch (fallbackErr: any) {
              console.warn('[AITutor] Fallback Gemini model error, using procedural engine:', fallbackErr?.message);
            }
          }
        }

        // Procedural High-Yield Fallback if Gemini not available or threw
        if (!generatedFullText) {
          sendEvent('state', { state: 'speaking', emotion: 'SPEAKING_STREAMING' });
          const proceduralExplanation = memoryEngine.generateFreshExplanation(
            topic || chapterTitle,
            chapterTitle,
            subject
          );

          const chunks = [
            `To explore **${chapterTitle}** using our "${chosenAngle}" approach:\n\n`,
            proceduralExplanation.explanationMarkdown,
            `\n\n### Self-Check Challenge:\n${proceduralExplanation.quickCheckQuestion}\n\n`,
            `*Solution:* ${proceduralExplanation.quickCheckAnswer}`,
          ];

          for (const piece of chunks) {
            generatedFullText += piece;
            sendEvent('token', { token: piece });
            await new Promise((r) => setTimeout(r, 60));
          }
        }

        // Final completion event with celebrating robot emotion
        sendEvent('state', { state: 'celebrating', emotion: 'CELEBRATE_DANCE' });
        sendEvent('done', {
          done: true,
          angle: chosenAngle,
          subject,
          chapterTitle,
        });

        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'AI Tutor streaming failed' },
      { status: 500 }
    );
  }
}

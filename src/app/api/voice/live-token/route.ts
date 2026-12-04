import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Modality, Tool, Type } from '@google/genai';
import { getAuthUser } from '@/lib/auth';
import { getGeminiApiKey, isGeminiAvailable } from '@/services/geminiClient';

export const runtime = 'nodejs';

const GEMINI_LIVE_MODEL = 'gemini-2.5-flash-native-audio-preview-12-2025';

const ALLOWED_LIVE_VOICES = new Set(['Aoede', 'Zephyr', 'Kore', 'Puck', 'Charon', 'Leda', 'Orus']);

// Simple in-memory per-client rate limiter (max 20 token mints per minute)
const tokenMintLog = new Map<string, number[]>();
const MAX_MINTS_PER_MINUTE = 20;

function checkTokenRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const timestamps = (tokenMintLog.get(clientKey) || []).filter((t) => now - t < 60_000);
  if (timestamps.length >= MAX_MINTS_PER_MINUTE) {
    tokenMintLog.set(clientKey, timestamps);
    return false;
  }
  timestamps.push(now);
  tokenMintLog.set(clientKey, timestamps);
  return true;
}

const LIVE_TUTOR_TOOLS: Tool[] = [
  {
    functionDeclarations: [
      {
        name: 'GetStudentProfile',
        description:
          'Returns the current student profile, selected Indian state, education board, class/grade, active subject, and preferred language.',
        parameters: {
          type: Type.OBJECT,
          properties: {},
        },
      },
      {
        name: 'SearchStudyMaterials',
        description:
          'Searches official syllabus lessons, chapters, and stored government textbook PDFs for a topic or keyword.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description: 'Topic, chapter title, or keyword to search for.',
            },
            subject: {
              type: Type.STRING,
              description: 'Optional subject filter such as Physics, Chemistry, Mathematics, Biology, or Science.',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'RetrievePDFContent',
        description:
          'Retrieves relevant excerpts from the student uploaded PDFs in their private Study Buddy document vault.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description: 'Question or chapter/concept keyword to look up in uploaded PDFs.',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'GetLearningProgress',
        description:
          'Returns the student learning progress, completed chapters, weak concepts, and total study minutes.',
        parameters: {
          type: Type.OBJECT,
          properties: {},
        },
      },
      {
        name: 'GenerateQuiz',
        description:
          'Generates practice quiz questions for the requested topic and subject from Study Buddy.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            topic: {
              type: Type.STRING,
              description: 'The topic or chapter to quiz the student on.',
            },
            subject: {
              type: Type.STRING,
              description: 'Subject name (e.g., Physics, Biology, Mathematics).',
            },
            count: {
              type: Type.NUMBER,
              description: 'Number of questions to return (1 to 5).',
            },
          },
          required: ['topic'],
        },
      },
      {
        name: 'GetWeeklyLearningPlan',
        description:
          'Retrieves the student 7-day weekly study schedule and today micro-deadlines.',
        parameters: {
          type: Type.OBJECT,
          properties: {},
        },
      },
    ],
  },
];

export async function POST(req: NextRequest) {
  try {
    if (!isGeminiAvailable()) {
      return NextResponse.json(
        {
          success: false,
          error: 'GEMINI_API_KEY is not configured on the server. Add it to .env.local to use Gemini Live.',
        },
        { status: 503 }
      );
    }

    const authUser = await getAuthUser(req);
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const rateKey = authUser?.id || clientIp;

    if (!checkTokenRateLimit(rateKey)) {
      return NextResponse.json(
        { success: false, error: 'Too many voice session requests. Please wait a few seconds.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const state = typeof body.state === 'string' && body.state.trim() ? body.state.trim() : 'Andhra Pradesh';
    const boardCategory =
      typeof body.boardCategory === 'string' && body.boardCategory.trim() ? body.boardCategory.trim() : 'CBSE';
    const classGrade =
      typeof body.classGrade === 'string' && body.classGrade.trim() ? body.classGrade.trim() : 'Class 10';
    const activeSubject =
      typeof body.activeSubject === 'string' && body.activeSubject.trim() ? body.activeSubject.trim() : 'Science';
    const preferredLanguage =
      typeof body.preferredLanguage === 'string' && body.preferredLanguage.trim()
        ? body.preferredLanguage.trim()
        : 'English';
    const chapterTitle =
      typeof body.chapterTitle === 'string' && body.chapterTitle.trim()
        ? body.chapterTitle.trim()
        : '';
    const pdfExcerpt =
      typeof body.pdfExcerpt === 'string' && body.pdfExcerpt.trim()
        ? body.pdfExcerpt.trim().slice(0, 1800)
        : '';
    const requestedVoice = typeof body.voiceName === 'string' ? body.voiceName.trim() : 'Aoede';
    const voiceName = ALLOWED_LIVE_VOICES.has(requestedVoice) ? requestedVoice : 'Aoede';

    const studentLabel = authUser?.name ? authUser.name : 'the student';

    const systemInstruction = [
      `You are Study Buddy, a warm, intelligent, patient personal tutor speaking with ${studentLabel}.`,
      `Student academic context: ${state}, ${boardCategory}, ${classGrade}, currently studying ${activeSubject} (preferred language: ${preferredLanguage}).`,
      chapterTitle ? `Currently Open Lesson / Chapter: ${chapterTitle}.` : '',
      pdfExcerpt ? `Active Lesson Reference Context:\n${pdfExcerpt}` : '',
      `Personality & Speaking Style:`,
      `- Sound like a real, friendly human tutor—natural, encouraging, and clear.`,
      `- You are comfortable understanding Indian English accents and Indian school/intermediate terminology.`,
      `- Keep simple answers short (2-3 natural sentences). For complex concepts, explain step by step using everyday life examples, then ask a short check-in question.`,
      `- Never use robotic customer-service clichés like "Certainly, I would be delighted to assist you", and do not repeat greetings or self-introductions after the conversation begins.`,
      `- Allow interruptions naturally: if the student interrupts, listen and pivot smoothly.`,
      `Study Buddy Knowledge & Tools:`,
      `- Always call RetrievePDFContent when the student asks about their uploaded PDFs or notes. Never invent or claim to have read PDF content that was not returned by the tool.`,
      `- Call SearchStudyMaterials for syllabus topics or stored textbooks, GenerateQuiz when they ask for a quiz, GetLearningProgress for progress/weak topics, and GetWeeklyLearningPlan for their study schedule.`,
      `- Strictly zero emojis in any text or transcription.`,
    ]
      .filter(Boolean)
      .join('\n');

    const apiKey = getGeminiApiKey();
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1alpha' },
    });

    const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();

    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: GEMINI_LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            temperature: 0.65,
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName,
                },
              },
            },
            systemInstruction,
            tools: LIVE_TUTOR_TOOLS,
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            sessionResumption: {},
          },
        },
      },
    });

    if (!token?.name) {
      throw new Error('Gemini did not return an ephemeral auth token.');
    }

    return NextResponse.json({
      success: true,
      token: token.name,
      model: GEMINI_LIVE_MODEL,
      voiceName,
      expiresAt: expireTime,
    });
  } catch (err: any) {
    console.error('[LiveToken] Ephemeral token error:', err?.message || 'Unknown error');
    const msg = String(err?.message || '');
    const status = msg.includes('429') || msg.toLowerCase().includes('quota') ? 429 : 500;
    return NextResponse.json(
      {
        success: false,
        error: msg || 'Failed to create Gemini Live session token.',
      },
      { status }
    );
  }
}

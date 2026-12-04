import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { ACTIVE_LLM_MODELS, validateLlmConfig } from '@/lib/llm/client';
import { sanitizeInputForPrompt, stripEmojis } from '@/services/geminiClient';
import { normalizeMarkdownText } from '@/lib/live-class/lessonLoader';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const LiveNotesRequestSchema = z.object({
  board: z.enum(['CBSE', 'ICSE', 'STATE_BOARD']).default('CBSE'),
  state: z.string().min(1).max(100).default('Andhra Pradesh'),
  classLevel: z.string().min(1).max(80).default('Class 10'),
  stream: z.string().max(80).optional(),
  medium: z.string().min(1).max(60).default('English'),
  subject: z.string().min(1).max(100),
  chapter: z.string().min(1).max(200),
  topic: z.string().min(1).max(250),
  depth: z.enum(['STANDARD', 'SIMPLIFIED', 'EXAM_PREP']).default('STANDARD'),
  liveTranscriptChunk: z.string().max(3000).optional(),
  pdfPageNumber: z.number().int().positive().optional(),
  pdfPageText: z.string().max(8000).optional(),
});

function buildLiveNotesPrompt(data: z.infer<typeof LiveNotesRequestSchema>): string {
  const depthInstruction =
    data.depth === 'SIMPLIFIED'
      ? 'Explain using beginner-friendly analogies, short crystal-clear sentences, and relatable Indian everyday examples.'
      : data.depth === 'EXAM_PREP'
      ? 'Focus intensely on high-yield board exam definitions, marking-scheme keywords, common examiner traps, formulas, and concise point-wise revision.'
      : 'Balance intuitive conceptual clarity with rigorous NCERT/SCERT curriculum definitions, formulas, and worked reasoning.';

  const boardLabel =
    data.board === 'STATE_BOARD' ? `${data.state} State Board (SCERT)` : data.board;

  const pdfGrounding = data.pdfPageText
    ? `\nGrounded Official Textbook Page ${data.pdfPageNumber || ''} Excerpt (summarize and explain this accurately without inventing unprinted page numbers):\n"""\n${sanitizeInputForPrompt(
        data.pdfPageText
      )}\n"""`
    : '\nNo textbook PDF page text was supplied; strictly follow the verified official syllabus curriculum and do NOT cite or fabricate textbook page numbers.';

  const transcriptGrounding = data.liveTranscriptChunk
    ? `\nLive Instructor Context:\n${sanitizeInputForPrompt(data.liveTranscriptChunk)}`
    : '';

  return `You are SmartEdu AI Live Class Note-Taker generating real-time structured study notes for an Indian student attending class.

Academic Context:
- Education Board: ${boardLabel}
- Class / Level: ${data.classLevel}${data.stream && data.stream !== 'GENERAL' ? ` (${data.stream})` : ''}
- Subject: ${data.subject}
- Chapter: ${data.chapter}
- Active Topic: ${data.topic}
- Medium of Instruction: ${data.medium}
- Note Depth Mode: ${data.depth} (${depthInstruction})
${pdfGrounding}
${transcriptGrounding}

Format your output strictly as clean GitHub-Flavored Markdown with these EXACT five H2 headings:

## Topic Overview
(2 to 3 crisp sentences explaining what this topic covers and why it matters in ${boardLabel} ${data.classLevel}.)

## Key Concepts & Definitions
(Scannable bullet points defining each core term, principle, or step clearly.)

## Important Formulas / Dates / Laws
(A clean Markdown callout blockquote or Markdown table highlighting governing formulas, equations, laws, dates, or S.I. units relevant to ${data.subject}. Use standard LaTeX \`$...$\` / \`$$...$$\` cleanly where appropriate.)

## Exam-Focused Points
(3 to 5 bullet points tailored specifically to ${boardLabel} exam patterns—common mistakes to avoid, 1M/2M/4M keywords, and scoring tips.)

## Quick Self-Check
(2 to 3 short recall questions labeled **Q1**, **Q2**, etc., each immediately followed by **Answer:** so students can self-test.)

STRICT CONSTRAINTS:
- Output ONLY valid Markdown with real UTF-8 newlines. Never wrap the entire reply in markdown code fences.
- Strictly zero emojis anywhere.
- Never hallucinate textbook page numbers.`;
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json().catch(() => null);
    const parsed = LiveNotesRequestSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          code: 'INVALID_REQUEST',
          error: 'Invalid live notes request payload.',
          details: parsed.error.errors,
        },
        { status: 400 }
      );
    }

    const llmCfg = validateLlmConfig();
    if (!llmCfg.ok) {
      return NextResponse.json(
        {
          success: false,
          code: llmCfg.code,
          error: llmCfg.message,
        },
        { status: 503 }
      );
    }

    const data = parsed.data;
    const prompt = buildLiveNotesPrompt(data);
    const ai = new GoogleGenAI({ apiKey: llmCfg.apiKey });
    const modelsToTry = Array.from(new Set([llmCfg.primaryModel, ...ACTIVE_LLM_MODELS]));

    const encoder = new TextEncoder();

    const readable = new ReadableStream({
      async start(controller) {
        let lastErr: any = null;
        try {
          for (const model of modelsToTry) {
            try {
              const streamResult = await Promise.race([
                ai.models.generateContentStream({
                  model,
                  contents: prompt,
                  config: {
                    temperature: data.depth === 'EXAM_PREP' ? 0.25 : 0.4,
                    maxOutputTokens: 2048,
                  },
                }),
                new Promise<never>((_, reject) =>
                  setTimeout(() => reject(new Error(`Gemini timeout (${model})`)), 18_000)
                ),
              ]);

              let rawFullText = '';
              for await (const chunk of streamResult) {
                const token = stripEmojis(chunk.text || '');
                if (token) {
                  rawFullText += token;
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify({ token, model })}\n\n`
                    )
                  );
                }
              }

              const normalizedFull = normalizeMarkdownText(rawFullText);
              if (normalizedFull.length > 0) {
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({
                      done: true,
                      model,
                      fullText: normalizedFull,
                    })}\n\n`
                  )
                );
                controller.close();
                return;
              }
            } catch (modelErr: any) {
              lastErr = modelErr;
              console.warn(
                `[LiveNotesAPI] Model ${model} failed:`,
                modelErr?.message || String(modelErr)
              );
            }
          }

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                error:
                  lastErr?.message ||
                  'All Gemini Flash models timed out or reached rate limits. Please retry.',
              })}\n\n`
            )
          );
          controller.close();
        } catch (err: any) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                error: err?.message || 'Unexpected error streaming live class notes.',
              })}\n\n`
            )
          );
          controller.close();
        }
      },
    });

    return new Response(readable, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err: any) {
    console.error('[LiveNotesAPI] Fatal error:', err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to generate streaming live notes.',
      },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  generateChatCompletion,
  streamChatCompletion,
  validateLlmConfig,
} from '@/lib/llm/client';
import { sanitizeForSpeech } from '@/lib/voice/sanitizeForSpeech';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ChatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant', 'system']),
        content: z.string().min(1).max(8000),
      })
    )
    .min(1),
  mode: z.enum(['text', 'voice']).default('text'),
  stream: z.boolean().optional(),
  language: z.string().optional(),
  studentContext: z
    .object({
      state: z.string().optional(),
      board: z.string().optional(),
      classLevel: z.string().optional(),
      stream: z.string().optional(),
      subject: z.string().optional(),
      chapterTitle: z.string().optional(),
      pdfExcerpt: z.string().optional(),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const configCheck = validateLlmConfig();
    if (!configCheck.ok) {
      return NextResponse.json(
        { success: false, code: configCheck.code, error: configCheck.message },
        { status: 503 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = ChatRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          code: 'INVALID_REQUEST',
          error: 'Invalid chat request payload.',
          details: parsed.error.errors,
        },
        { status: 400 }
      );
    }

    const { messages, mode, stream, studentContext, language } = parsed.data;
    const shouldStream = mode === 'text' && stream === true;

    if (shouldStream) {
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          try {
            let fullText = '';
            let usedModel = configCheck.primaryModel;
            for await (const part of streamChatCompletion({
              messages,
              mode,
              studentContext,
              language,
            })) {
              fullText += part.token;
              usedModel = part.model;
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ token: part.token, model: usedModel })}\n\n`)
              );
            }
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ done: true, model: usedModel, fullText })}\n\n`)
            );
            controller.close();
          } catch (streamErr: any) {
            console.error('[AIChat] Streaming error:', streamErr?.message || streamErr);
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ error: streamErr?.message || 'LLM stream error' })}\n\n`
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
    }

    // Complete JSON mode (low-latency voice turns & structured UI chat)
    const result = await generateChatCompletion({
      messages,
      mode,
      studentContext,
      language,
    });

    const spokenReply = sanitizeForSpeech(result.text);
    const subjectLabel = studentContext?.chapterTitle || studentContext?.subject || 'this topic';

    return NextResponse.json({
      success: true,
      mode,
      model: result.model,
      latencyMs: result.latencyMs,
      reply: result.text,
      spokenReply,
      suggestedFollowUps: [
        `Give me a quick 2-question check on ${subjectLabel}`,
        `Show an everyday life example of ${subjectLabel}`,
      ],
    });
  } catch (err: any) {
    console.error('[AIChat] Error:', err?.message || err);
    const status = typeof err?.status === 'number' ? err.status : 502;
    return NextResponse.json(
      {
        success: false,
        code: err?.code || 'LLM_UPSTREAM_ERROR',
        error: err?.message || 'Failed to get response from LLM provider.',
      },
      { status }
    );
  }
}

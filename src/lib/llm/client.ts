import { GoogleGenAI } from '@google/genai';
import { sanitizeInputForPrompt, stripEmojis } from '@/services/geminiClient';

export const ACTIVE_LLM_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
] as const;

export function resolveLlmApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '';
  const trimmed = key.trim();
  if (!trimmed || trimmed.includes('your-gemini-api-key')) {
    return null;
  }
  return trimmed;
}

export function validateLlmConfig(): { ok: true; apiKey: string; primaryModel: string } | { ok: false; code: 'LLM_KEY_MISSING'; message: string } {
  const apiKey = resolveLlmApiKey();
  if (!apiKey) {
    return {
      ok: false,
      code: 'LLM_KEY_MISSING',
      message: 'GEMINI_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY) is missing in .env.local.',
    };
  }
  const configured = process.env.GEMINI_MODEL_ID?.trim();
  // Prefer verified responsive models first if configured model is absent or known to be overloaded
  const primaryModel =
    configured && configured !== 'gemini-3.8-flash' ? configured : ACTIVE_LLM_MODELS[0];
  return { ok: true, apiKey, primaryModel };
}

export interface LlmStudentContext {
  state?: string;
  board?: string;
  classLevel?: string;
  stream?: string;
  subject?: string;
  chapterTitle?: string;
  pdfExcerpt?: string;
}

export interface ChatMessageInput {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export function buildTutorSystemPrompt(opts: {
  mode: 'text' | 'voice';
  studentContext?: LlmStudentContext;
  language?: string;
}): string {
  const ctx = opts.studentContext || {};
  const contextLine = [
    ctx.state ? `State: ${ctx.state}` : '',
    ctx.board ? `Board: ${ctx.board}` : '',
    ctx.classLevel ? `Class: ${ctx.classLevel}` : '',
    ctx.stream ? `Stream: ${ctx.stream}` : '',
    ctx.subject ? `Subject: ${ctx.subject}` : '',
    ctx.chapterTitle ? `Active Lesson/Chapter: ${ctx.chapterTitle}` : '',
    opts.language ? `Preferred Language: ${opts.language}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const base = [
    `You are Study Buddy, a warm, encouraging, and accurate Indian curriculum tutor.`,
    contextLine ? `Student Context: ${contextLine}.` : '',
    ctx.pdfExcerpt ? `Open Lesson Reference Excerpt:\n${sanitizeInputForPrompt(ctx.pdfExcerpt.slice(0, 2000))}` : '',
    `Rules: Strictly zero emojis. Stay accurate to the student's board and class level. Never invent textbook page numbers or unretrieved PDF quotes.`,
  ];

  if (opts.mode === 'voice') {
    base.push(
      `Voice Mode Rules: Output ONLY the final 2 to 4 warm, clear, conversational spoken sentences directly to the student. Do NOT output internal drafts, meta-commentary, labels (such as "Final Polish:" or "Draft:"), quotation marks wrapping the whole reply, Markdown formatting (**bold**, # headings, bullet symbols, code blocks), or raw URLs.`
    );
  } else {
    base.push(
      `Text Mode Rules: Explain clearly with definitions, formulas, SI units, and a concise worked example or check-in question.`
    );
  }

  return base.filter(Boolean).join('\n\n');
}

function buildConversationPrompt(messages: ChatMessageInput[]): string {
  return messages
    .filter((m) => m.role !== 'system' && m.content.trim().length > 0)
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${sanitizeInputForPrompt(m.content)}`)
    .join('\n\n');
}

export async function generateChatCompletion(opts: {
  messages: ChatMessageInput[];
  mode: 'text' | 'voice';
  studentContext?: LlmStudentContext;
  language?: string;
}): Promise<{ text: string; model: string; latencyMs: number }> {
  const cfg = validateLlmConfig();
  if (!cfg.ok) {
    throw Object.assign(new Error(cfg.message), { code: cfg.code, status: 503 });
  }

  const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
  const systemInstruction = buildTutorSystemPrompt(opts);
  const contents = buildConversationPrompt(opts.messages);
  const modelsToTry = Array.from(new Set([cfg.primaryModel, ...ACTIVE_LLM_MODELS]));

  let lastErr: any = null;
  const startedAt = Date.now();

  for (const model of modelsToTry) {
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: opts.mode === 'voice' ? 0.55 : 0.35,
            maxOutputTokens: opts.mode === 'voice' ? 450 : 2048,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout calling ${model}`)), 12_000)
        ),
      ]);

      const text = stripEmojis((response.text || '').trim());
      if (text) {
        return { text, model, latencyMs: Date.now() - startedAt };
      }
    } catch (err: any) {
      lastErr = err;
      console.warn(`[LLMGateway] Model ${model} failed:`, err?.message || err);
    }
  }

  throw Object.assign(
    new Error(lastErr?.message || 'All configured Gemini models failed to respond.'),
    { status: 502 }
  );
}

export async function* streamChatCompletion(opts: {
  messages: ChatMessageInput[];
  mode: 'text' | 'voice';
  studentContext?: LlmStudentContext;
  language?: string;
}): AsyncGenerator<{ token: string; model: string }> {
  const cfg = validateLlmConfig();
  if (!cfg.ok) {
    throw Object.assign(new Error(cfg.message), { code: cfg.code, status: 503 });
  }

  const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
  const systemInstruction = buildTutorSystemPrompt(opts);
  const contents = buildConversationPrompt(opts.messages);
  const modelsToTry = Array.from(new Set([cfg.primaryModel, ...ACTIVE_LLM_MODELS]));

  let lastErr: any = null;
  for (const model of modelsToTry) {
    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction,
          temperature: opts.mode === 'voice' ? 0.55 : 0.35,
          maxOutputTokens: opts.mode === 'voice' ? 450 : 2048,
        },
      });

      let emitted = false;
      for await (const chunk of stream) {
        const token = stripEmojis(chunk.text ?? '');
        if (token) {
          emitted = true;
          yield { token, model };
        }
      }
      if (emitted) return;
    } catch (err: any) {
      lastErr = err;
      console.warn(`[LLMGateway] Stream model ${model} failed:`, err?.message || err);
    }
  }

  throw Object.assign(
    new Error(lastErr?.message || 'Streaming LLM response failed across all candidate models.'),
    { status: 502 }
  );
}

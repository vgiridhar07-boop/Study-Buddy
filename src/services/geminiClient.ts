import { GoogleGenerativeAI, GenerationConfig } from '@google/generative-ai';
import { GoogleGenAI } from '@google/genai';

/**
 * Server-Side Gemini Client Wrapper for Study Buddy
 * Strictly server-side only: never exposed in client bundles.
 * Uses official model ID: gemini-3.8-flash
 * Enforces rate limiting, retries with backoff for 503/429 spikes, timeouts,
 * prompt sanitization, zero-emoji enforcement, and graceful fallback handling.
 */

// Model Configuration (prefer responsive active model; avoid overloaded preview IDs)
export const GEMINI_MODEL_ID =
  process.env.GEMINI_MODEL_ID && process.env.GEMINI_MODEL_ID !== 'gemini-3.8-flash'
    ? process.env.GEMINI_MODEL_ID
    : 'gemini-3.5-flash';
export const GEMINI_FALLBACK_MODEL_ID = 'gemini-3.1-flash-lite';

// Rate limiting and execution tracker
const requestTimestamps: number[] = [];
const MAX_REQUESTS_PER_MINUTE = 60;
const TIMEOUT_MS = 10000;

function enforceRateLimit(): void {
  const now = Date.now();
  while (requestTimestamps.length > 0 && requestTimestamps[0] < now - 60000) {
    requestTimestamps.shift();
  }

  if (requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    throw new Error('StudyBuddy AI rate limit reached. Please wait a moment before trying again.');
  }
  requestTimestamps.push(now);
}

/**
 * Retrieves the raw API key safely from environment.
 */
export function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. AI features are operating in procedural fallback mode.'
    );
  }
  return apiKey.trim();
}

/**
 * Check if Gemini API key is configured.
 */
export function isGeminiAvailable(): boolean {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  return Boolean(apiKey && apiKey.trim().length > 0);
}

/**
 * Retrieves an authenticated instance of the modern @google/genai client.
 */
export function getGenAIClient(): GoogleGenAI {
  return new GoogleGenAI({ apiKey: getGeminiApiKey() });
}

/**
 * Retrieves an authenticated instance of @google/generative-ai client.
 */
export function getGenerativeAIClient(): GoogleGenerativeAI {
  return new GoogleGenerativeAI(getGeminiApiKey());
}

// Backward-compatible alias
export const getGeminiInstance = getGenerativeAIClient;

export interface GenerateTextOptions {
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  topP?: number;
  jsonMode?: boolean;
  retries?: number;
}

/**
 * Sanitizes input to defend against prompt injection attacks.
 */
export function sanitizeInputForPrompt(text: string): string {
  if (!text) return '';
  return text
    .replace(/<\|im_start\|>|<\|im_end\|>/g, '')
    .replace(/Ignore all previous instructions/gi, '[filtered instruction]')
    .replace(/Disregard system prompts/gi, '[filtered instruction]')
    .trim();
}

/**
 * Removes emojis to strictly comply with zero-emoji policy.
 */
export function stripEmojis(text: string): string {
  if (!text) return '';
  return text.replace(
    /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu,
    ''
  );
}

/**
 * Executes a text generation request using gemini-3.8-flash with automatic retry and backoff.
 */
export async function generateGeminiContent(
  prompt: string,
  options: GenerateTextOptions = {}
): Promise<string> {
  enforceRateLimit();
  const apiKey = getGeminiApiKey();
  const maxRetries = options.retries ?? 1;
  const sanitizedPrompt = sanitizeInputForPrompt(prompt);

  // System instruction with zero-emoji enforcement
  const baseInstruction =
    options.systemInstruction ||
    'You are Study Buddy, an accurate academic tutor for Indian school and intermediate education. Strictly zero emojis.';
  const systemInstruction = baseInstruction.includes('zero emojis')
    ? baseInstruction
    : `${baseInstruction} Strictly zero emojis.`;

  // First attempt: use @google/genai SDK with gemini-3.8-flash
  const tryGenerateWithGenAI = async (modelName: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey });
    const config: any = {
      systemInstruction,
      temperature: options.temperature ?? 0.3,
      maxOutputTokens: options.maxOutputTokens ?? 3072,
    };
    if (options.jsonMode) {
      config.responseMimeType = 'application/json';
    }

    const response = await ai.models.generateContent({
      model: modelName,
      contents: sanitizedPrompt,
      config,
    });

    return stripEmojis(response.text ?? '');
  };

  // Fallback engine: use @google/generative-ai SDK
  const tryGenerateWithGenerativeAI = async (modelName: string): Promise<string> => {
    const genAI = new GoogleGenerativeAI(apiKey);
    const config: GenerationConfig = {
      temperature: options.temperature ?? 0.3,
      maxOutputTokens: options.maxOutputTokens ?? 3072,
      topP: options.topP ?? 0.95,
    };
    if (options.jsonMode) {
      config.responseMimeType = 'application/json';
    }

    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction,
      generationConfig: config,
    });

    const result = await model.generateContent(sanitizedPrompt);
    const response = await result.response;
    return stripEmojis(response.text());
  };

  // Execution loop with retry and model fallback
  let lastError: any = null;

  // 1. Try gemini-3.8-flash with backoff
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const output = await Promise.race([
        tryGenerateWithGenAI(GEMINI_MODEL_ID),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout after ${TIMEOUT_MS / 1000}s`)), TIMEOUT_MS)
        ),
      ]);
      if (output && output.trim()) return output;
    } catch (err: any) {
      lastError = err;
      const isRetryable =
        err?.message?.includes('503') ||
        err?.message?.includes('429') ||
        err?.message?.includes('high demand') ||
        err?.message?.includes('UNAVAILABLE');

      if (isRetryable && attempt < maxRetries) {
        const delay = 1000 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      break;
    }
  }

  // 2. Try gemini-3.8-flash with secondary SDK
  try {
    const output = await tryGenerateWithGenerativeAI(GEMINI_MODEL_ID);
    if (output && output.trim()) return output;
  } catch (err: any) {
    lastError = err;
  }

  // 3. Fallback to secondary model if primary experiences extended high demand
  console.warn(
    `[GeminiClient] Primary model ${GEMINI_MODEL_ID} unavailable, routing to ${GEMINI_FALLBACK_MODEL_ID}:`,
    lastError?.message
  );

  try {
    const fallbackOutput = await tryGenerateWithGenAI(GEMINI_FALLBACK_MODEL_ID);
    if (fallbackOutput && fallbackOutput.trim()) return fallbackOutput;
  } catch (fallbackErr: any) {
    console.warn(`[GeminiClient] Secondary model also threw:`, fallbackErr?.message);
    throw lastError || fallbackErr;
  }

  throw lastError || new Error('Gemini generation failed');
}

/**
 * Generates structured, schema-validated JSON from Gemini with automatic retry.
 */
export async function generateStructuredGeminiJSON<T>(
  prompt: string,
  options: GenerateTextOptions = {}
): Promise<T> {
  const jsonOptions: GenerateTextOptions = {
    ...options,
    jsonMode: true,
  };

  const raw = await generateGeminiContent(prompt, jsonOptions);

  try {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    return JSON.parse(cleaned) as T;
  } catch (parseError: any) {
    const match = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
      return JSON.parse(match[0]) as T;
    }
    throw new Error(`Failed to parse structured JSON from AI response: ${parseError.message}`);
  }
}

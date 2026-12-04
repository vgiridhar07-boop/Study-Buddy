import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import {
  GEMINI_MODEL_ID,
  generateGeminiContent,
  isGeminiAvailable,
  stripEmojis,
} from '@/services/geminiClient';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';

export const runtime = 'nodejs';

/**
 * Unified Study Buddy AI Feature Endpoint
 * Model: gemini-3.8-flash
 * Modes: explain | quiz | summary
 * Authentication: Enforced via Bearer token in Authorization header or studybuddy_session cookie.
 */
export async function POST(req: NextRequest) {
  // 1. Enforce Authentication
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) {
    return errorResponse;
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { mode, topic, syllabus, contextNotes } = body as {
      mode: 'explain' | 'quiz' | 'summary';
      topic: string;
      syllabus?: string;
      contextNotes?: string;
    };

    // 2. Validate Input Parameters
    if (!topic || typeof topic !== 'string' || !topic.trim()) {
      return NextResponse.json(
        { error: "Provide a valid, non-empty 'topic' string." },
        { status: 400 }
      );
    }

    if (!mode || !['explain', 'quiz', 'summary'].includes(mode)) {
      return NextResponse.json(
        { error: "Provide valid mode ('explain' | 'quiz' | 'summary')." },
        { status: 400 }
      );
    }

    const modeInstructions: Record<'explain' | 'quiz' | 'summary', string> = {
      explain:
        'Break down the topic step by step with clear definitions, fundamental principles, worked numerical examples, and common exam pitfalls to avoid.',
      quiz:
        'Generate 5 targeted practice questions (mix of MCQ and short answer questions) with answers, marking criteria, and brief step-by-step explanations at the end.',
      summary:
        'Create concise high-yield revision notes with key formulas and technical terms, bulleted takeaways, and a quick self-check list.',
    };

    const cleanTopic = topic.trim();
    const prompt = [
      `Student: ${user.name} (${user.email})`,
      `Curriculum / Syllabus: ${syllabus || 'Indian State Board & National Standards'}`,
      `Study Mode: ${mode.toUpperCase()}`,
      `Instruction: ${modeInstructions[mode]}`,
      contextNotes ? `Reference Notes:\n${contextNotes}` : '',
      `Target Topic: ${cleanTopic}`,
      `Constraint: Strictly ZERO emojis. Explicitly flag any assumptions or missing context.`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const systemInstruction =
      'You are Study Buddy, an accurate, encouraging academic tutor. Stay grounded in the provided notes and syllabus; explicitly flag any assumptions or missing context. Strictly zero emojis.';

    let generatedOutput = '';

    // 3. Route to Gemini 3.8 Flash
    if (isGeminiAvailable()) {
      try {
        generatedOutput = await generateGeminiContent(prompt, {
          systemInstruction,
          temperature: 0.3,
          maxOutputTokens: 3072,
        });
      } catch (geminiErr: any) {
        console.error('[StudyGenerate] Gemini 3.8 Flash error:', geminiErr?.message);
      }
    }

    // 4. Procedural Grounded Fallback if LLM is offline or in error
    if (!generatedOutput) {
      const procedural = memoryEngine.generateFreshExplanation(cleanTopic, 'General Concept', 'Academic');
      if (mode === 'explain') {
        generatedOutput = procedural.explanationMarkdown;
      } else if (mode === 'quiz') {
        generatedOutput = `### Self-Check Practice Quiz for ${cleanTopic}\n\n**Question 1:** ${procedural.quickCheckQuestion}\n\n**Answer:** ${procedural.quickCheckAnswer}`;
      } else {
        generatedOutput = `### Quick Revision Summary: ${cleanTopic}\n\n${procedural.explanationMarkdown.substring(0, 500)}...\n\n- Key Check: ${procedural.quickCheckQuestion}`;
      }
    }

    return NextResponse.json({
      success: true,
      model: GEMINI_MODEL_ID,
      mode,
      topic: cleanTopic,
      output: stripEmojis(generatedOutput),
    });
  } catch (err: any) {
    console.error('Unified Study Buddy AI error:', err);
    return NextResponse.json(
      {
        error: 'AI generation failed',
        details: err?.message || 'Internal server error',
      },
      { status: 502 }
    );
  }
}

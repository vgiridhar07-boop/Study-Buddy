import { NextRequest, NextResponse } from 'next/server';
import { memoryEngine } from '@/services/studyBuddyMemoryEngine';
import {
  isGeminiAvailable,
  generateGeminiContent,
  stripEmojis,
  GEMINI_MODEL_ID,
} from '@/services/geminiClient';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      topic = 'Gauss Law and Electric Flux',
      chapterTitle = 'Electric Charges and Fields',
      subject = 'Physics',
      board = 'State Board',
      grade = 'Class 12',
    } = body;

    let explanationMarkdown = '';
    let quickCheckQuestion = '';
    let quickCheckAnswer = '';
    let modelUsed = 'procedural';

    if (isGeminiAvailable()) {
      try {
        const prompt = `You are Study Buddy, an academic tutor for ${board} ${grade} in ${subject}.
Explain the topic: "${topic}" (Chapter: "${chapterTitle}").
Format your explanation in clear markdown with:
1. Concept Definition & Physical Meaning
2. Mathematical Formula (KaTeX LaTeX format) & SI Units
3. One Worked Numerical Problem with Step-by-Step Solution
4. Common Exam Mistakes to Avoid
5. One Quick Self-Check Question with Answer

Strictly ZERO emojis. Keep formulas mathematically precise.`;

        const aiOutput = await generateGeminiContent(prompt, {
          temperature: 0.3,
          maxOutputTokens: 2048,
        });

        if (aiOutput && aiOutput.trim()) {
          explanationMarkdown = stripEmojis(aiOutput);
          modelUsed = GEMINI_MODEL_ID;
        }
      } catch (geminiErr: any) {
        console.warn('[ExplainFresh] Gemini generation note:', geminiErr?.message);
      }
    }

    // High-yield procedural fallback if LLM is offline
    if (!explanationMarkdown) {
      const procedural = memoryEngine.generateFreshExplanation(topic, chapterTitle, subject);
      explanationMarkdown = procedural.explanationMarkdown;
      quickCheckQuestion = procedural.quickCheckQuestion;
      quickCheckAnswer = procedural.quickCheckAnswer;
    }

    return NextResponse.json({
      success: true,
      model: modelUsed,
      data: {
        topic,
        chapterTitle,
        subject,
        explanationMarkdown,
        quickCheckQuestion,
        quickCheckAnswer,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Fresh explanation generation failed' },
      { status: 500 }
    );
  }
}

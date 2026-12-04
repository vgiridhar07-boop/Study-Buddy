import { NextRequest, NextResponse } from 'next/server';
import { generateChatCompletion, validateLlmConfig } from '@/lib/llm/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const runLiveTest = searchParams.get('test') === '1' || searchParams.get('test') === 'true';

  const cfg = validateLlmConfig();
  if (!cfg.ok) {
    return NextResponse.json(
      {
        status: 'misconfigured',
        keyPresent: false,
        code: cfg.code,
        message: cfg.message,
      },
      { status: 503 }
    );
  }

  if (!runLiveTest) {
    return NextResponse.json({
      status: 'configured',
      keyPresent: true,
      primaryModel: cfg.primaryModel,
    });
  }

  try {
    const ping = await generateChatCompletion({
      messages: [{ role: 'user', content: 'Reply with two words: Study Ready.' }],
      mode: 'voice',
    });

    return NextResponse.json({
      status: 'ok',
      keyPresent: true,
      model: ping.model,
      latencyMs: ping.latencyMs,
      sampleOutput: ping.text,
    });
  } catch (err: any) {
    console.error('[AIHealth] Live ping failed:', err?.message || err);
    return NextResponse.json(
      {
        status: 'error',
        keyPresent: true,
        primaryModel: cfg.primaryModel,
        error: err?.message || 'Live LLM ping failed',
      },
      { status: 502 }
    );
  }
}

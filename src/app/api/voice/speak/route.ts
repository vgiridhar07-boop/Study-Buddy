import { NextRequest } from 'next/server';
import { Communicate } from 'edge-tts-universal';
import { sanitizeForSpeech } from '@/lib/voice/sanitizeForSpeech';

export const runtime = 'nodejs';

const VOICE_PRESETS = {
  emma: 'en-US-EmmaMultilingualNeural',
  ava: 'en-US-AvaMultilingualNeural',
  brian: 'en-US-BrianMultilingualNeural',
  ana: 'en-US-AnaNeural',
} as const;

const INDIAN_LANGUAGE_VOICES: Record<string, string> = {
  hindi: 'hi-IN-SwaraNeural',
  hi: 'hi-IN-SwaraNeural',
  telugu: 'te-IN-ShrutiNeural',
  te: 'te-IN-ShrutiNeural',
  tamil: 'ta-IN-PallaviNeural',
  ta: 'ta-IN-PallaviNeural',
  kannada: 'kn-IN-SapnaNeural',
  kn: 'kn-IN-SapnaNeural',
  malayalam: 'ml-IN-SobhanaNeural',
  ml: 'ml-IN-SobhanaNeural',
  bengali: 'bn-IN-TanishaaNeural',
  bn: 'bn-IN-TanishaaNeural',
  marathi: 'mr-IN-AarohiNeural',
  mr: 'mr-IN-AarohiNeural',
  gujarati: 'gu-IN-DhwaniNeural',
  gu: 'gu-IN-DhwaniNeural',
  urdu: 'ur-IN-GulNeural',
  ur: 'ur-IN-GulNeural',
};

const ALLOWED_VOICES = new Set<string>([
  ...Object.values(VOICE_PRESETS),
  ...Object.values(INDIAN_LANGUAGE_VOICES),
  'en-IN-NeerjaExpressiveNeural',
  'en-IN-NeerjaNeural',
  'en-IN-PrabhatNeural',
]);

function resolveVoice(requestedVoice?: string, language?: string): string {
  if (requestedVoice && ALLOWED_VOICES.has(requestedVoice)) {
    return requestedVoice;
  }
  const langKey = (language || '').trim().toLowerCase();
  if (langKey && INDIAN_LANGUAGE_VOICES[langKey]) {
    return INDIAN_LANGUAGE_VOICES[langKey];
  }
  return VOICE_PRESETS.emma;
}

function formatRate(rateNum?: number): string {
  if (typeof rateNum !== 'number' || !Number.isFinite(rateNum)) return '+0%';
  const clamped = Math.max(0.6, Math.min(1.6, rateNum));
  const pct = Math.round((clamped - 1) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawText = typeof body.text === 'string' ? body.text : '';
    const cleaned = sanitizeForSpeech(rawText);

    if (!cleaned) {
      return new Response(JSON.stringify({ error: 'Text is required for speech synthesis.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Cap single TTS chunk length to keep latency fast
    const textToSpeak = cleaned.slice(0, 1200);
    const voice = resolveVoice(body.voice, body.language);
    const rate = formatRate(body.rate);

    const communicate = new Communicate(textToSpeak, {
      voice,
      rate,
      connectionTimeout: 10000,
    });

    const audioChunks: Buffer[] = [];
    for await (const chunk of communicate.stream()) {
      if (chunk.type === 'audio' && chunk.data) {
        audioChunks.push(chunk.data);
      }
    }

    if (audioChunks.length === 0) {
      return new Response(JSON.stringify({ error: 'No audio returned from neural TTS.' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const audioBuffer = Buffer.concat(audioChunks);
    return new Response(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioBuffer.byteLength.toString(),
        'Cache-Control': 'no-store',
        'X-TTS-Voice': voice,
      },
    });
  } catch (err: any) {
    console.error('[VoiceSpeak] Neural TTS error:', err?.message || err);
    return new Response(
      JSON.stringify({ error: err?.message || 'Neural TTS synthesis failed.' }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

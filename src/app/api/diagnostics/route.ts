import { NextRequest, NextResponse } from 'next/server';
import {
  GEMINI_MODEL_ID,
  isGeminiAvailable,
  generateGeminiContent,
} from '@/services/geminiClient';
import { JWT_SECRET, signSessionToken, verifySessionToken } from '@/lib/auth';

export const runtime = 'nodejs';

/**
 * GET /api/diagnostics
 * Health and diagnostics endpoint to verify:
 * 1. Google OAuth 2.0 configuration
 * 2. JWT session signing and verification round-trip
 * 3. Gemini 3.8 Flash model status and live output check
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const probeAi = url.searchParams.get('probe') === 'true';

  const googleClientId =
    process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const origin = url.origin;

  // 1. Google OAuth Diagnostics
  const googleConfigured = Boolean(
    googleClientId &&
      googleClientId.trim() !== '' &&
      !googleClientId.includes('your-google')
  );

  const googleDiagnostics = {
    configured: googleConfigured,
    clientIdPrefix: googleConfigured ? googleClientId!.substring(0, 12) + '...' : 'NOT_CONFIGURED',
    hasClientSecret: Boolean(
      googleClientSecret &&
        googleClientSecret.trim().length > 0 &&
        !googleClientSecret.includes('your-google')
    ),
    authorizedJavascriptOrigin: origin,
    authorizedRedirectUri: `${origin}/auth/callback`,
    googleAuthSetupGuide: 'See GOOGLE_AUTH_SETUP.md for complete Google Cloud Console checklist.',
  };

  // 2. JWT Session Token Round-Trip Test
  const testSub = 'test-student-vgiri';
  const testEmail = 'vgiri@smartedu.study';
  const testToken = signSessionToken({ sub: testSub, email: testEmail });
  const verifiedPayload = verifySessionToken(testToken);
  const jwtRoundtripSuccess =
    verifiedPayload?.sub === testSub && verifiedPayload?.email === testEmail;

  // 3. Gemini 3.8 Flash Diagnostics
  const geminiConfigured = isGeminiAvailable();
  let aiProbeResult: {
    tested: boolean;
    success?: boolean;
    output?: string;
    error?: string;
  } = { tested: false };

  if (probeAi && geminiConfigured) {
    try {
      const probeText = await generateGeminiContent('Confirm: Study Buddy online.', {
        temperature: 0.1,
        maxOutputTokens: 60,
      });
      aiProbeResult = {
        tested: true,
        success: Boolean(probeText && probeText.length > 0),
        output: probeText.trim(),
      };
    } catch (probeErr: any) {
      aiProbeResult = {
        tested: true,
        success: false,
        error: probeErr.message || String(probeErr),
      };
    }
  }

  const allSystemsHealthy = jwtRoundtripSuccess && geminiConfigured;

  return NextResponse.json({
    status: allSystemsHealthy ? 'OPERATIONAL' : 'CONFIGURATION_PENDING',
    timestamp: new Date().toISOString(),
    environment: {
      geminiModelId: GEMINI_MODEL_ID,
      jwtConfigured: Boolean(JWT_SECRET),
      jwtRoundtripValid: jwtRoundtripSuccess,
    },
    googleAuth: googleDiagnostics,
    geminiAi: {
      available: geminiConfigured,
      model: GEMINI_MODEL_ID,
      liveProbe: aiProbeResult,
    },
  });
}

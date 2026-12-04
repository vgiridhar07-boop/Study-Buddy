import { NextRequest, NextResponse } from 'next/server';
import { OAuth2Client } from 'google-auth-library';
import { createServerClient } from '@supabase/ssr';
import { logTelemetry } from '@/lib/logger';
import { signSessionToken } from '@/lib/auth';
import { Database } from '@/types/database.types';

export const runtime = 'nodejs';

/**
 * 1. POST /api/auth/google
 * Verifies Google ID Token sent from frontend Google Identity Services (One-Tap or Sign-In button).
 * Enforces audience check, email_verified check, upserts student profile, and issues signed session JWT & cookie.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { idToken } = body;

    if (!idToken || typeof idToken !== 'string') {
      logTelemetry('GoogleAuth', 'WARN', 'Missing or invalid idToken in request body');
      return NextResponse.json(
        {
          error: 'Missing or invalid idToken. Expected { idToken: string } in JSON payload.',
        },
        { status: 400 }
      );
    }

    const googleClientId =
      process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    if (!googleClientId || googleClientId.trim() === '' || googleClientId.includes('your-google')) {
      logTelemetry('GoogleAuth', 'ERROR', 'Server GOOGLE_CLIENT_ID environment variable is missing');
      return NextResponse.json(
        {
          error: 'Google OAuth not configured on server.',
          details: 'Please set GOOGLE_CLIENT_ID in .env.local to enable Google token verification.',
          help: 'See GOOGLE_AUTH_SETUP.md for configuration steps.',
        },
        { status: 500 }
      );
    }

    const oauthClient = new OAuth2Client(googleClientId.trim());

    let payload: any = null;
    try {
      const ticket = await oauthClient.verifyIdToken({
        idToken,
        audience: googleClientId.trim(),
      });
      payload = ticket.getPayload();
    } catch (verifyErr: any) {
      logTelemetry('GoogleAuth', 'ERROR', 'Google token verification failed', {}, verifyErr);
      return NextResponse.json(
        {
          error: 'Google token verification failed',
          details: verifyErr.message || 'The Google ID token could not be verified by Google OAuth2.',
        },
        { status: 401 }
      );
    }

    if (!payload?.sub || !payload.email) {
      logTelemetry('GoogleAuth', 'WARN', 'Token payload missing sub or email');
      return NextResponse.json(
        { error: 'Unverified Google account payload: missing user identifier or email' },
        { status: 401 }
      );
    }

    if (!payload.email_verified) {
      logTelemetry('GoogleAuth', 'WARN', 'Unverified email in Google payload', { email: payload.email });
      return NextResponse.json(
        { error: 'Unverified Google account payload: email address is not marked verified by Google' },
        { status: 401 }
      );
    }

    // Normalized user object
    const user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name || payload.email.split('@')[0] || 'Student',
      picture: payload.picture || null,
      avatar: payload.picture || null,
      isAuthenticated: true,
      authProvider: 'google',
    };

    // Sign 7-day backend session JWT
    const sessionToken = signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      picture: user.picture,
    });

    // Sync verified user profile to Supabase if configured
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('dummy')) {
      try {
        const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
          cookies: {
            getAll: () => request.cookies.getAll(),
            setAll: () => {},
          },
        });
        await supabase.from('user_profiles').upsert(
          {
            id: user.id,
            email: user.email,
            full_name: user.name,
            avatar_url: user.picture,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      } catch (dbErr) {
        logTelemetry('GoogleAuth', 'WARN', 'Supabase user_profile sync notice', {}, dbErr);
      }
    }

    const response = NextResponse.json(
      {
        success: true,
        token: sessionToken,
        user,
      },
      { status: 200 }
    );

    // Set secure HttpOnly session cookie
    response.cookies.set('studybuddy_session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    // Set client-accessible auth marker cookie
    response.cookies.set('studybuddy_authenticated', 'true', {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    logTelemetry('GoogleAuth', 'INFO', 'Google ID token verified successfully', {
      email: user.email,
      sub: user.id,
    });

    return response;
  } catch (err: any) {
    logTelemetry('GoogleAuth', 'ERROR', 'Unhandled error in POST /api/auth/google', {}, err);
    return NextResponse.json(
      {
        error: 'Google authentication processing failed',
        details: err?.message || 'Internal server error',
      },
      { status: 500 }
    );
  }
}

/**
 * 2. GET /api/auth/google
 * Initiates the Google OAuth 2.0 authorization code redirect flow for browser-based redirect sign-in.
 */
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const redirectTo = requestUrl.searchParams.get('redirectTo') || '/dashboard';
  const origin = requestUrl.origin;
  const callbackUrl = `${origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`;

  // 1. Direct Google OAuth 2.0 Flow
  const googleClientId =
    process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  if (googleClientId && googleClientId.trim() !== '' && !googleClientId.includes('your-google')) {
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', googleClientId.trim());
    authUrl.searchParams.set('redirect_uri', `${origin}/auth/callback`);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('prompt', 'select_account');
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('state', redirectTo);

    logTelemetry('GoogleAuth', 'INFO', 'Initiating direct Google OAuth 2.0 redirect flow', {
      clientIdPrefix: googleClientId.substring(0, 10),
    });
    return NextResponse.redirect(authUrl.toString());
  }

  // 2. Supabase Auth with Google Provider
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('dummy')) {
    try {
      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: () => {},
        },
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl,
          queryParams: {
            prompt: 'select_account',
            access_type: 'offline',
          },
        },
      });

      if (!error && data?.url) {
        logTelemetry('GoogleAuth', 'INFO', 'Initiating Supabase Google OAuth flow');
        return NextResponse.redirect(data.url);
      }
    } catch (sbErr) {
      logTelemetry('GoogleAuth', 'ERROR', 'Supabase OAuth initialization failed', {}, sbErr);
    }
  }

  // 3. Informative error redirect if unconfigured
  logTelemetry('GoogleAuth', 'WARN', 'Google OAuth credentials missing in environment');
  const errorMsg =
    'Google OAuth credentials not configured. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local (Authorized Redirect URI: ' +
    origin +
    '/auth/callback).';
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(errorMsg)}`);
}

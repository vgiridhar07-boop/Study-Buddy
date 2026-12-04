import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import { Database } from '@/types/database.types';
import { logTelemetry } from '@/lib/logger';
import { signSessionToken } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const oauthError = requestUrl.searchParams.get('error');
  const next = requestUrl.searchParams.get('next') || requestUrl.searchParams.get('state') || '/dashboard';

  // 1. Handle user cancellation or OAuth error from provider
  if (oauthError) {
    const errorDesc = requestUrl.searchParams.get('error_description') || oauthError;
    logTelemetry('AuthCallback', 'WARN', 'OAuth error from provider', { error: oauthError, description: errorDesc });
    return NextResponse.redirect(`${requestUrl.origin}/login?error=${encodeURIComponent(errorDesc)}`);
  }

  // 2. Authorization code exchange
  if (code) {
    // A. Check for direct Google OAuth 2.0 exchange
    const googleClientId = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

    const hasValidClientId = Boolean(googleClientId && googleClientId.trim() !== '' && !googleClientId.includes('your-google'));
    const hasValidClientSecret = Boolean(googleClientSecret && googleClientSecret.trim() !== '' && !googleClientSecret.includes('your-google'));

    if (hasValidClientId) {
      if (!hasValidClientSecret) {
        logTelemetry('AuthCallback', 'WARN', 'GOOGLE_CLIENT_SECRET missing for code exchange');
        const errMsg = 'GOOGLE_CLIENT_SECRET is missing or unconfigured in .env.local. It is required for the Google OAuth authorization code exchange.';
        return NextResponse.redirect(`${requestUrl.origin}/login?error=${encodeURIComponent(errMsg)}`);
      }

      try {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: googleClientId!.trim(),
            client_secret: googleClientSecret!.trim(),
            redirect_uri: `${requestUrl.origin}/auth/callback`,
            grant_type: 'authorization_code',
          }),
        });

        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.access_token) {
          logTelemetry('AuthCallback', 'ERROR', 'Direct Google token exchange failed', tokenData);
          const detail = tokenData?.error_description || tokenData?.error || 'Google token exchange failed';
          return NextResponse.redirect(`${requestUrl.origin}/login?error=${encodeURIComponent('Google token exchange error: ' + detail)}`);
        }

        // Fetch verified user profile
        const userinfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const googleUser = await userinfoRes.json();

        const response = NextResponse.redirect(`${requestUrl.origin}${next}`);
        const sessionPayload = {
          id: googleUser.sub,
          email: googleUser.email,
          name: googleUser.name || googleUser.email?.split('@')[0] || 'Google Student',
          avatar: googleUser.picture || '',
          googleLinked: true,
          authenticatedAt: new Date().toISOString(),
        };

        const sessionToken = signSessionToken({
          sub: googleUser.sub,
          email: googleUser.email,
          name: googleUser.name || googleUser.email?.split('@')[0] || 'Google Student',
          picture: googleUser.picture || null,
        });

        // Set secure HttpOnly session cookie
        response.cookies.set('studybuddy_session', sessionToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24 * 30, // 30 days
        });

        // Set client-accessible auth marker cookie
        response.cookies.set('studybuddy_authenticated', 'true', {
          httpOnly: false,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24 * 30,
        });

        // Sync verified profile to Supabase database if available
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
            await supabase.from('user_profiles').upsert({
              id: googleUser.sub,
              email: googleUser.email || '',
              full_name: googleUser.name || 'Google Student',
              avatar_url: googleUser.picture || null,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'id' });
          } catch (dbSyncErr) {
            logTelemetry('AuthCallback', 'WARN', 'Profile database sync notice', {}, dbSyncErr);
          }
        }

        logTelemetry('AuthCallback', 'INFO', 'Direct Google OAuth session established successfully', { email: googleUser.email });
        return response;
      } catch (directOAuthErr: any) {
        logTelemetry('AuthCallback', 'ERROR', 'Direct Google OAuth exchange exception', {}, directOAuthErr);
        return NextResponse.redirect(`${requestUrl.origin}/login?error=GoogleAuthFailed`);
      }
    }

    // B. Supabase Auth Exchange
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('dummy')) {
      const cookieStore = request.cookies;
      const response = NextResponse.redirect(`${requestUrl.origin}${next}`);

      const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
            cookiesToSet.forEach(({ name, value, options }) => {
              response.cookies.set(name, value, options as CookieOptions);
            });
          },
        },
      });

      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        logTelemetry('AuthCallback', 'ERROR', 'Supabase code exchange failed', {}, error);
        return NextResponse.redirect(`${requestUrl.origin}/login?error=${encodeURIComponent(error.message || 'ExchangeFailed')}`);
      }

      // Sync verified Google user profile to user_profiles table
      if (data?.user) {
        try {
          const user = data.user;
          const fullName = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Student';
          const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture || null;
          await supabase.from('user_profiles').upsert({
            id: user.id,
            email: user.email || '',
            full_name: fullName,
            avatar_url: avatarUrl,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch (profileErr) {
          logTelemetry('AuthCallback', 'WARN', 'Profile upsert notice', {}, profileErr);
        }
      }

      logTelemetry('AuthCallback', 'INFO', 'Auth session established via Supabase callback');
      return response;
    }
  }

  return NextResponse.redirect(`${requestUrl.origin}/login`);
}

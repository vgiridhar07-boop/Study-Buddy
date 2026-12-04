import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { Database } from '@/types/database.types';

const EDGE_JWT_SECRET =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === 'production' ? '' : 'studybuddy-jwt-secret-secure-key-2026-auth');

async function verifyEdgeJwt(token: string, secret: string): Promise<Record<string, any> | null> {
  if (!secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const sigBytes = Uint8Array.from(
    atob(sigB64.replace(/-/g, '+').replace(/_/g, '/')),
    (c) => c.charCodeAt(0)
  );
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes,
    encoder.encode(`${headerB64}.${payloadB64}`)
  );
  if (!valid) return null;

  const parsed = JSON.parse(atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/')));
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (parsed.exp && parsed.exp <= nowSeconds) return null;
  return parsed;
}

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return response;
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options as CookieOptions)
        );
      },
    },
  });

  // 1. Refresh Supabase auth session if configured
  let user: any = null;
  if (supabaseUrl && !supabaseUrl.includes('dummy')) {
    try {
      const { data } = await supabase.auth.getUser();
      user = data.user;
    } catch {
      // Supabase session check error
    }
  }

  // 2. Check for signed direct session cookie (JWT verified in Edge runtime)
  const directSessionCookie = request.cookies.get('studybuddy_session')?.value;
  let directUser: any = null;
  if (directSessionCookie && directSessionCookie.includes('.')) {
    try {
      const parsedJwt = await verifyEdgeJwt(directSessionCookie, EDGE_JWT_SECRET);
      if (parsedJwt?.sub) {
        directUser = {
          id: parsedJwt.sub,
          email: parsedJwt.email,
          name: parsedJwt.name || parsedJwt.email?.split('@')[0] || 'Student',
          picture: parsedJwt.picture || null,
        };
      }
    } catch {
      // Invalid or expired session cookie
    }
  }

  const authenticatedUser = user || directUser;

  const pathname = request.nextUrl.pathname;

  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/signup');
  const isProtectedRoute =
    pathname === '/' ||
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/live-class') ||
    pathname.startsWith('/vault') ||
    pathname.startsWith('/syllabus') ||
    pathname.startsWith('/onboarding');

  // Case 1: Unauthenticated user accessing protected route
  if (!authenticatedUser && isProtectedRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/login';
    redirectUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // Case 2 & 3: Authenticated user routing logic
  if (authenticatedUser) {
    let onboardingCompleted = false;

    if (user && supabaseUrl && !supabaseUrl.includes('dummy')) {
      try {
        const { data: profile } = await supabase
          .from('user_profiles')
          .select('onboarding_completed')
          .eq('id', user.id)
          .maybeSingle();
        onboardingCompleted = profile?.onboarding_completed === true;
      } catch {}
    } else if (directUser) {
      onboardingCompleted = true; // Direct authenticated Google user
    }

    // Authenticated user visits /login or /signup
    if (isAuthRoute) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = onboardingCompleted ? '/dashboard' : '/onboarding';
      return NextResponse.redirect(redirectUrl);
    }

    // Authenticated user visits /dashboard or /vault with incomplete onboarding
    if ((pathname.startsWith('/dashboard') || pathname.startsWith('/vault')) && !onboardingCompleted) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = '/onboarding';
      return NextResponse.redirect(redirectUrl);
    }

    // Authenticated user visits /onboarding after completing onboarding
    if (pathname === '/onboarding' && onboardingCompleted) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = '/dashboard';
      return NextResponse.redirect(redirectUrl);
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public|fonts|worklets|sw.js|manifest.json|pdf\\.worker\\.min\\.mjs|.*\\.(?:svg|png|jpg|jpeg|gif|webp|js|mjs|css|wasm)$).*)',
  ],
};

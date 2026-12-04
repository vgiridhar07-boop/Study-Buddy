import jwt from 'jsonwebtoken';
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { Database } from '@/types/database.types';

export const JWT_SECRET =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === 'production'
    ? (() => {
        throw new Error('JWT_SECRET environment variable must be set in production');
      })()
    : 'studybuddy-jwt-secret-secure-key-2026-auth');

export interface AuthUserPayload {
  sub: string;
  email: string;
  name?: string;
  picture?: string | null;
  [key: string]: any;
}

export interface SessionUserData {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  authProvider?: string;
  isAuthenticated: boolean;
}

/**
 * Signs a session JWT token with a 7-day expiration.
 */
export function signSessionToken(payload: AuthUserPayload): string {
  return jwt.sign(
    {
      sub: payload.sub,
      email: payload.email,
      name: payload.name || 'Student',
      picture: payload.picture || null,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * Verifies and decodes a signed session JWT token.
 */
export function verifySessionToken(token: string): AuthUserPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthUserPayload;
  } catch {
    return null;
  }
}

/**
 * Retrieves the authenticated student user from:
 * 1. Bearer token in the Authorization header
 * 2. `studybuddy_session` cookie (JWT or legacy JSON)
 * 3. Supabase auth session
 */
export async function getAuthUser(request: NextRequest | Request): Promise<SessionUserData | null> {
  try {
    // 1. Authorization: Bearer <token>
    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const verified = verifySessionToken(token);
      if (verified && verified.sub) {
        return {
          id: verified.sub,
          email: verified.email,
          name: verified.name || verified.email?.split('@')[0] || 'Student',
          avatar: verified.picture || undefined,
          authProvider: 'jwt',
          isAuthenticated: true,
        };
      }
    }

    // 2. Cookie: studybuddy_session
    let cookieValue: string | undefined;
    if ('cookies' in request && typeof request.cookies.get === 'function') {
      cookieValue = request.cookies.get('studybuddy_session')?.value;
    } else {
      const cookieHeader = request.headers.get('cookie') || '';
      const match = cookieHeader.match(/studybuddy_session=([^;]+)/);
      if (match) cookieValue = decodeURIComponent(match[1]);
    }

    if (cookieValue) {
      // Only accept cryptographically verified JWT session cookies
      const jwtPayload = verifySessionToken(cookieValue);
      if (jwtPayload && jwtPayload.sub) {
        return {
          id: jwtPayload.sub,
          email: jwtPayload.email,
          name: jwtPayload.name || jwtPayload.email?.split('@')[0] || 'Student',
          avatar: jwtPayload.picture || undefined,
          authProvider: 'google',
          isAuthenticated: true,
        };
      }
    }

    // 3. Supabase Auth Session
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('dummy')) {
      try {
        const cookieStore = 'cookies' in request && typeof request.cookies.getAll === 'function'
          ? request.cookies
          : null;

        if (cookieStore) {
          const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
            cookies: {
              getAll: () => cookieStore.getAll(),
              setAll: () => {},
            },
          });
          const { data } = await supabase.auth.getUser();
          if (data?.user) {
            const user = data.user;
            return {
              id: user.id,
              email: user.email || '',
              name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Student',
              avatar: user.user_metadata?.avatar_url || undefined,
              authProvider: user.app_metadata?.provider || 'supabase',
              isAuthenticated: true,
            };
          }
        }
      } catch {
        // Supabase error
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Enforces authentication on API route handlers.
 * Returns the authenticated user or a 401 Unauthorized NextResponse.
 */
export async function requireAuth(
  request: NextRequest | Request
): Promise<{ user: SessionUserData; errorResponse: null } | { user: null; errorResponse: NextResponse }> {
  const user = await getAuthUser(request);
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Unauthorized: Valid session token or Bearer authentication required' },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

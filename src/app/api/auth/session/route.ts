import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, signSessionToken } from '@/lib/auth';

export const runtime = 'nodejs';

/**
 * POST /api/auth/session
 * Issues a signed local-dev demo session cookie when running outside production.
 */
export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Demo session disabled in production' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const sub = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : 'student-vgiri-demo';
  const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim() : 'vgiri@smartedu.study';
  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : 'vgiri';
  const picture = typeof body.avatarUrl === 'string' ? body.avatarUrl : null;

  const sessionToken = signSessionToken({ sub, email, name, picture });
  const response = NextResponse.json({
    authenticated: true,
    user: { id: sub, name, email, avatar: picture || '', isAuthenticated: true },
  });

  response.cookies.set('studybuddy_session', sessionToken, {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  response.cookies.set('studybuddy_authenticated', 'true', {
    httpOnly: false,
    secure: false,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthUser(request);

    if (user && user.id) {
      return NextResponse.json({
        authenticated: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          avatar: user.avatar || '',
          isAuthenticated: true,
          authProvider: user.authProvider || 'google',
        },
      });
    }

    return NextResponse.json({
      authenticated: false,
      user: null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { authenticated: false, error: err.message || 'Session verification failed' },
      { status: 500 }
    );
  }
}

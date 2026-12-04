import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl && !supabaseUrl.includes('dummy')) {
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Ignore Supabase signOut if unconfigured or failed
      }
    }

    const response = NextResponse.json({
      success: true,
      message: 'Logged out successfully',
    });

    response.cookies.set('studybuddy_session', '', { maxAge: 0, path: '/' });
    response.cookies.set('studybuddy_authenticated', '', { maxAge: 0, path: '/' });

    return response;
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Logout failed' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl && !supabaseUrl.includes('dummy')) {
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Ignore if Supabase unconfigured
      }
    }

    const response = NextResponse.redirect(new URL('/login', req.url));
    response.cookies.set('studybuddy_session', '', { maxAge: 0, path: '/' });
    response.cookies.set('studybuddy_authenticated', '', { maxAge: 0, path: '/' });

    return response;
  } catch {
    return NextResponse.redirect(new URL('/login', req.url));
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseRouteClient } from '@/lib/supabase/server';

function sanitizeRedirectPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/planner';
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const nextPath = sanitizeRedirectPath(searchParams.get('next'));
  const errorDesc = searchParams.get('error_description') || searchParams.get('error');

  if (errorDesc) {
    const authUrl = new URL('/auth', origin);
    authUrl.searchParams.set('next', nextPath);
    authUrl.searchParams.set('authError', errorDesc);
    return NextResponse.redirect(authUrl);
  }

  if (code) {
    const redirectUrl = new URL(nextPath, origin);
    const response = NextResponse.redirect(redirectUrl);
    const supabase = createSupabaseRouteClient(request, response);

    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return response;
      }
      const authUrl = new URL('/auth', origin);
      authUrl.searchParams.set('next', nextPath);
      authUrl.searchParams.set('authError', error.message);
      return NextResponse.redirect(authUrl);
    }
  }

  const fallbackUrl = new URL('/auth', origin);
  fallbackUrl.searchParams.set('next', nextPath);
  return NextResponse.redirect(fallbackUrl);
}

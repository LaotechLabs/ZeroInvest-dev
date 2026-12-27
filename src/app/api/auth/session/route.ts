import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { UserPreferencesSchema } from '@/contracts/domain';
import {
  createSupabaseRouteClient,
  getVerifiedSupabaseSession,
} from '@/lib/supabase/server';
import {
  buildUserSession,
  encodeSessionCookie,
  getRequestSession,
  handleRouteError,
  isDemoAuthAllowed,
  repoMergeGuestPreferences,
  SESSION_COOKIE_NAME,
} from '@/server/repository';

const SignInBodySchema = z.object({
  provider: z.enum(['email', 'google', 'sync']).default('email'),
  email: z.string().email().optional(),
  name: z.string().optional(),
  guestPreferences: UserPreferencesSchema.optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getRequestSession(req);
    return NextResponse.json({ session });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SignInBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Please enter a valid email address.',
          retryable: false,
        },
        { status: 400 }
      );
    }

    // If the user already has a verified Supabase Auth session, merge guest preferences cleanly
    const verifiedSession = await getVerifiedSupabaseSession(req);
    if (verifiedSession) {
      const mergedPreferences = repoMergeGuestPreferences(
        verifiedSession.id,
        parsed.data.guestPreferences
      );
      return NextResponse.json({
        session: verifiedSession,
        preferences: mergedPreferences,
      });
    }

    if (!isDemoAuthAllowed()) {
      return NextResponse.json(
        {
          code: 'FORBIDDEN',
          message: 'Please sign in with Google or verify your Email Magic Link / OTP.',
          retryable: false,
        },
        { status: 403 }
      );
    }

    const email =
      parsed.data.email ??
      (parsed.data.provider === 'google' ? 'investor@zeroinvest.in' : '');
    const session = buildUserSession(email, parsed.data.name);

    // Automatically merge saved guest Marketplace preferences on login
    const mergedPreferences = repoMergeGuestPreferences(
      session.id,
      parsed.data.guestPreferences
    );

    const response = NextResponse.json({ session, preferences: mergedPreferences });
    response.cookies.set(SESSION_COOKIE_NAME, encodeSessionCookie(session), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const response = NextResponse.json({ ok: true });
  const supabase = createSupabaseRouteClient(req, response);
  if (supabase) {
    await supabase.auth.signOut();
  }
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}

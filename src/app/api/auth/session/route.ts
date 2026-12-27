import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { UserPreferencesSchema } from '@/contracts/domain';
import {
  buildUserSession,
  encodeSessionCookie,
  getRequestSession,
  handleRouteError,
  repoMergeGuestPreferences,
  SESSION_COOKIE_NAME,
} from '@/server/repository';

const SignInBodySchema = z.object({
  provider: z.enum(['email', 'google']).default('email'),
  email: z.string().email().optional(),
  name: z.string().optional(),
  guestPreferences: UserPreferencesSchema.optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = getRequestSession(req);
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

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}

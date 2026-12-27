import { NextRequest, NextResponse } from 'next/server';
import { UserPreferencesSchema } from '@/contracts/domain';
import {
  handleRouteError,
  repoGetPreferences,
  repoSavePreferences,
  requireAuthSession,
} from '@/server/repository';

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuthSession(req);
    const preferences = repoGetPreferences(session.id);
    return NextResponse.json({ preferences });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requireAuthSession(req);
    const body = await req.json();
    const parsed = UserPreferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Invalid preferences payload.',
          details: parsed.error.flatten(),
          retryable: false,
        },
        { status: 400 }
      );
    }
    const preferences = repoSavePreferences(session.id, parsed.data);
    return NextResponse.json({ preferences });
  } catch (err) {
    return handleRouteError(err);
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { SavePlanRequestSchema } from '@/contracts/api';
import {
  handleRouteError,
  repoGetCurrentPlanAsync,
  repoSavePlanAsync,
  requireAuthSession,
} from '@/server/repository';

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuthSession(req);
    const current = await repoGetCurrentPlanAsync(session.id);
    return NextResponse.json(current);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requireAuthSession(req);
    const body = await req.json();
    const parsed = SavePlanRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Invalid plan update payload.',
          details: parsed.error.flatten(),
          retryable: false,
        },
        { status: 400 }
      );
    }
    const saved = await repoSavePlanAsync(session, parsed.data.plan);
    return NextResponse.json(saved);
  } catch (err) {
    return handleRouteError(err);
  }
}

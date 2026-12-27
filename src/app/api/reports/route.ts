import { NextRequest, NextResponse } from 'next/server';
import {
  handleRouteError,
  repoListUserReportsAsync,
  requireAuthSession,
} from '@/server/repository';

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuthSession(req);
    const reports = await repoListUserReportsAsync(session.id);
    return NextResponse.json({ reports });
  } catch (err) {
    return handleRouteError(err);
  }
}

import { NextRequest, NextResponse } from 'next/server';
import {
  getRequestSession,
  handleRouteError,
  repoResolveAuthorizedReport,
} from '@/server/repository';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ reportKey: string }> }
) {
  try {
    const { reportKey } = await context.params;
    const viewer = await getRequestSession(req);
    const resolved = repoResolveAuthorizedReport(reportKey, viewer);
    return NextResponse.json(resolved);
  } catch (err) {
    return handleRouteError(err);
  }
}

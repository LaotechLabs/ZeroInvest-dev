import { NextRequest, NextResponse } from 'next/server';
import {
  getRequestSession,
  handleRouteError,
  repoDeleteReportAsync,
  repoResolveAuthorizedReportAsync,
  requireAuthSession,
} from '@/server/repository';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ reportKey: string }> }
) {
  try {
    const { reportKey } = await context.params;
    const viewer = await getRequestSession(req);
    const resolved = await repoResolveAuthorizedReportAsync(reportKey, viewer);
    return NextResponse.json(resolved);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ reportKey: string }> }
) {
  try {
    const { reportKey } = await context.params;
    const owner = await requireAuthSession(req);
    const result = await repoDeleteReportAsync(reportKey, owner);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleRouteError(err);
  }
}

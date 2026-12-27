import { NextRequest, NextResponse } from 'next/server';
import { renderPlanPdfBuffer } from '@/server/pdf';
import {
  getRequestSession,
  handleRouteError,
  repoListActiveRepresentatives,
  repoResolveAuthorizedReportAsync,
} from '@/server/repository';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ reportKey: string }> }
) {
  try {
    const { reportKey } = await context.params;
    const viewer = await getRequestSession(req);
    const resolved = await repoResolveAuthorizedReportAsync(reportKey, viewer);
    const { representatives } = repoListActiveRepresentatives();
    const defaultRep = representatives.find((r) => r.isDefault) ?? representatives[0];

    const pdfBuffer = await renderPlanPdfBuffer({
      plan: resolved.plan,
      offerings: resolved.offerings,
      ownerEmail: resolved.ownerEmail,
      representative: defaultRep,
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="ZeroInvest-Plan.pdf"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

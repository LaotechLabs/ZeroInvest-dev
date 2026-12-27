import { NextRequest, NextResponse } from 'next/server';
import { UpdateReportShareRequestSchema } from '@/contracts/api';
import {
  handleRouteError,
  repoUpdateReportShare,
  requireAuthSession,
} from '@/server/repository';

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ reportKey: string }> }
) {
  try {
    const { reportKey } = await context.params;
    const owner = await requireAuthSession(req);
    const body = await req.json();
    const parsed = UpdateReportShareRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Please enter valid email addresses and access mode.',
          details: parsed.error.flatten(),
          retryable: false,
        },
        { status: 400 }
      );
    }
    const share = repoUpdateReportShare(reportKey, owner, parsed.data);
    return NextResponse.json({ share });
  } catch (err) {
    return handleRouteError(err);
  }
}

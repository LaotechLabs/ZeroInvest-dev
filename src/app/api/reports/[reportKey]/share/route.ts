import { NextRequest, NextResponse } from 'next/server';
import { UpdateReportShareRequestSchema } from '@/contracts/api';
import { sendReportSharedEmails } from '@/server/email';
import {
  handleRouteError,
  repoUpdateReportShareAsync,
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

    const { share, newlyAddedEmails } = await repoUpdateReportShareAsync(
      reportKey,
      owner,
      parsed.data
    );

    const origin =
      req.headers.get('origin') ||
      (req.headers.get('host') ? `https://${req.headers.get('host')}` : 'https://zero-invest-dev.vercel.app');
    const reportUrl = `${origin}/reports/${share.shareSlug}`;

    const emailNotification =
      share.accessMode !== 'PRIVATE' && newlyAddedEmails.length > 0
        ? await sendReportSharedEmails({
            recipients: newlyAddedEmails,
            ownerName: owner.name || owner.email,
            ownerEmail: owner.email,
            reportUrl,
            accessMode: share.accessMode,
          })
        : { sentTo: [], failedTo: [], status: 'none' as const };

    return NextResponse.json({ share, emailNotification });
  } catch (err) {
    return handleRouteError(err);
  }
}

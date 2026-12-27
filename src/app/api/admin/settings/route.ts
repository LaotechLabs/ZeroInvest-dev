import { NextRequest, NextResponse } from 'next/server';
import {
  AdminToggleOfferingRequestSchema,
  UpdatePlatformSettingsRequestSchema,
} from '@/contracts/api';
import {
  handleRouteError,
  repoGetSettingsAsync,
  repoUpdateOfferingFlags,
  repoUpdateSettingsAsync,
  requireAdminSession,
} from '@/server/repository';

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(req);
    return NextResponse.json({ settings: await repoGetSettingsAsync() });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAdminSession(req);
    const body = await req.json();
    const parsed = UpdatePlatformSettingsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Invalid platform settings payload.',
          details: parsed.error.flatten(),
          retryable: false,
        },
        { status: 400 }
      );
    }
    return NextResponse.json({ settings: await repoUpdateSettingsAsync(parsed.data) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdminSession(req);
    const body = await req.json();
    const parsed = AdminToggleOfferingRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Invalid offering flag update payload.',
          details: parsed.error.flatten(),
          retryable: false,
        },
        { status: 400 }
      );
    }
    return NextResponse.json({ offering: repoUpdateOfferingFlags(parsed.data) });
  } catch (err) {
    return handleRouteError(err);
  }
}

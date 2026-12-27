import { NextRequest, NextResponse } from 'next/server';
import {
  CreateRepresentativeRequestSchema,
  UpdateRepresentativeRequestSchema,
} from '@/contracts/api';
import {
  handleRouteError,
  repoAdminCreateRepresentative,
  repoAdminDeleteRepresentative,
  repoAdminListRepresentatives,
  repoAdminUpdateRepresentative,
  requireAdminSession,
} from '@/server/repository';

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(req);
    return NextResponse.json({ representatives: repoAdminListRepresentatives() });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdminSession(req);
    const body = await req.json();
    const parsed = CreateRepresentativeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Please provide valid representative details and an https:// booking URL.',
          details: parsed.error.flatten(),
          retryable: false,
        },
        { status: 400 }
      );
    }
    const representative = repoAdminCreateRepresentative(parsed.data);
    return NextResponse.json({ representative }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAdminSession(req);
    const body = await req.json();
    const parsed = UpdateRepresentativeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Invalid representative update payload.',
          details: parsed.error.flatten(),
          retryable: false,
        },
        { status: 400 }
      );
    }
    const representative = repoAdminUpdateRepresentative(parsed.data);
    return NextResponse.json({ representative });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdminSession(req);
    const id = req.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Missing representative id query parameter.',
          retryable: false,
        },
        { status: 400 }
      );
    }
    repoAdminDeleteRepresentative(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

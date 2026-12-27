import { NextRequest, NextResponse } from 'next/server';
import { OfferingsQuerySchema } from '@/contracts/api';
import { handleRouteError, repoListOfferings } from '@/server/repository';

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const rawQuery: Record<string, unknown> = {};

    const tierRaw = sp.get('tier');
    if (tierRaw === '1' || tierRaw === '2' || tierRaw === '3') {
      rawQuery.tier = Number(tierRaw);
    }
    const riskRaw = sp.get('risk');
    if (riskRaw) rawQuery.risk = riskRaw;

    const maxMinRaw = sp.get('maxMinTicket');
    if (maxMinRaw !== null && maxMinRaw !== '') rawQuery.maxMinTicket = Number(maxMinRaw);

    const minFloorRaw = sp.get('minTicketFloor');
    if (minFloorRaw !== null && minFloorRaw !== '') rawQuery.minTicketFloor = Number(minFloorRaw);

    const maxLockinRaw = sp.get('maxLockinMonths');
    if (maxLockinRaw !== null && maxLockinRaw !== '') rawQuery.maxLockinMonths = Number(maxLockinRaw);

    const instrumentType = sp.get('instrumentType');
    if (instrumentType) rawQuery.instrumentType = instrumentType;

    const partner = sp.get('partner');
    if (partner) rawQuery.partner = partner;

    const socialImpactOnly = sp.get('socialImpactOnly');
    if (socialImpactOnly === 'true') rawQuery.socialImpactOnly = true;

    const currency = sp.get('currency');
    if (currency === 'INR' || currency === 'USD') rawQuery.currency = currency;

    const q = sp.get('q');
    if (q) rawQuery.q = q;

    const parsed = OfferingsQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Invalid offerings filter parameters.',
          details: parsed.error.flatten(),
          retryable: false,
        },
        { status: 400 }
      );
    }

    const result = await repoListOfferings(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    return handleRouteError(err);
  }
}

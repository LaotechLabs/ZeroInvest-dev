import { NextRequest, NextResponse } from 'next/server';
import {
  getMarketIndexSummary,
  getOfferingMarketHistory,
  refreshMarketIndex,
} from '@/server/market-data';
import { handleRouteError, repoListOfferings } from '@/server/repository';

export async function GET(req: NextRequest) {
  try {
    const { offerings } = await repoListOfferings();
    const offeringId = req.nextUrl.searchParams.get('offeringId');
    if (offeringId) {
      const series = getOfferingMarketHistory(offeringId, offerings);
      if (!series) {
        return NextResponse.json({ error: 'No price history for this offering' }, { status: 404 });
      }
      return NextResponse.json(series);
    }
    return NextResponse.json(getMarketIndexSummary(offerings));
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST() {
  try {
    const { offerings } = await repoListOfferings();
    await refreshMarketIndex(offerings, { force: true });
    const refreshed = await repoListOfferings();
    return NextResponse.json(getMarketIndexSummary(refreshed.offerings));
  } catch (err) {
    return handleRouteError(err);
  }
}

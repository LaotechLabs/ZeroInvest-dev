import { NextResponse } from 'next/server';
import { getMarketIndexSummary, refreshMarketIndex } from '@/server/market-data';
import { handleRouteError, repoListOfferings } from '@/server/repository';

export async function GET() {
  try {
    const { offerings } = await repoListOfferings();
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

import { NextResponse } from 'next/server';
import { handleRouteError, repoListActiveRepresentatives } from '@/server/repository';

export async function GET() {
  try {
    return NextResponse.json(repoListActiveRepresentatives());
  } catch (err) {
    return handleRouteError(err);
  }
}

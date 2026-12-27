import { NextRequest, NextResponse } from 'next/server';
import { ComputePlanRequestSchema } from '@/contracts/api';
import { computeDeterministicPlan, enhancePlanWithOpenRouter } from '@/engine';
import {
  getOpenRouterApiKey,
  getOpenRouterModel,
  isOpenRouterDevMode,
} from '@/server/env';
import {
  handleRouteError,
  repoGetPreferences,
  repoGetSettings,
  repoListOfferings,
  repoSavePlan,
  requireAuthSession,
} from '@/server/repository';

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuthSession(req);
    const body = await req.json();
    const parsed = ComputePlanRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Please double-check your finances and life goals.',
          details: parsed.error.flatten(),
          retryable: false,
        },
        { status: 400 }
      );
    }

    const settings = repoGetSettings();
    const catalog = await repoListOfferings();
    const effectivePrefs = parsed.data.preferences ?? repoGetPreferences(session.id);

    const deterministic = computeDeterministicPlan(
      parsed.data.profile,
      parsed.data.goals,
      catalog.offerings,
      effectivePrefs,
      settings.defaultInflationRate,
      {
        inflationRate: settings.defaultInflationRate,
        socialImpactPriorityEnabled: settings.socialImpactPriorityEnabled,
        socialImpactTieBreakerPct: settings.socialImpactTieBreakerPct,
        userId: session.id,
        planId: `plan-${session.id}`,
      }
    );

    let finalPlan = deterministic;
    let aiFallbackUsed = !parsed.data.useAi;

    if (parsed.data.useAi) {
      const enhanced = await enhancePlanWithOpenRouter(
        deterministic,
        catalog.offerings,
        effectivePrefs,
        {
          apiKey: getOpenRouterApiKey(),
          model: getOpenRouterModel(),
          devMode: isOpenRouterDevMode(),
        }
      );
      finalPlan = enhanced.plan;
      aiFallbackUsed = enhanced.aiFallbackUsed;
    }

    const saved = repoSavePlan(session, finalPlan);
    return NextResponse.json({
      plan: saved.plan,
      aiFallbackUsed,
      share: saved.share,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

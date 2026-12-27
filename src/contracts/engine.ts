import {
  LifeGoal,
  Offering,
  UserFinanceProfile,
  UserPreferences,
  ZeroInvestPlan,
} from './domain';

/**
 * Contract C3: Financial Engine & AI Selector Interface
 * Location: src/contracts/engine.ts
 * Boundary: M1 (Engine) <-> M2 (API Routes)
 */

export interface EngineComputeOptions {
  inflationRate?: number;
  socialImpactPriorityEnabled?: boolean;
  socialImpactTieBreakerPct?: number; // defaults to 0.005 (±0.5%)
  referenceYear?: number;
  userId?: string;
  planId?: string;
}

export interface OpenRouterEnhanceOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  devMode?: boolean;
}

export interface OpenRouterEnhanceResult {
  plan: ZeroInvestPlan;
  aiFallbackUsed: boolean;
  fallbackReason?: string;
}

export type ComputeDeterministicPlanFn = (
  profile: UserFinanceProfile,
  goals: LifeGoal[],
  offerings: Offering[],
  preferences?: UserPreferences,
  inflationRate?: number,
  options?: EngineComputeOptions
) => ZeroInvestPlan;

export type EnhancePlanWithOpenRouterFn = (
  deterministicPlan: ZeroInvestPlan,
  eligibleOfferings: Offering[],
  preferences?: UserPreferences,
  options?: OpenRouterEnhanceOptions
) => Promise<OpenRouterEnhanceResult>;

export interface ZeroInvestEngineContract {
  computeDeterministicPlan: ComputeDeterministicPlanFn;
  enhancePlanWithOpenRouter: EnhancePlanWithOpenRouterFn;
}

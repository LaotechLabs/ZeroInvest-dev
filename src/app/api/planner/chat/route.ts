import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getOpenRouterApiKey, getOpenRouterModel } from '@/server/env';

const SuggestedModificationSchema = z.object({
  label: z.string(),
  action: z.enum([
    'SET_CONSERVATIVE',
    'SET_BALANCED',
    'SET_GROWTH',
    'ENABLE_GROWTH_BOOST',
    'DISABLE_GROWTH_BOOST',
    'OPEN_MARKETPLACE',
  ]),
});

export type SuggestedModification = z.infer<typeof SuggestedModificationSchema>;

const ChatRequestSchema = z.object({
  profile: z.object({
    investableCapitalInr: z.number(),
    existingSafeReservesInr: z.number(),
    monthlyInvestableInr: z.number(),
    monthlyExpensesInr: z.number().optional(),
    riskComfort: z.enum(['CONSERVATIVE', 'BALANCED', 'GROWTH']),
    isNri: z.boolean(),
    isAccredited: z.boolean(),
    allowTier3Acceleration: z.boolean(),
  }),
  goals: z.array(
    z.object({
      title: z.string(),
      costTodayInr: z.number(),
      targetYear: z.number(),
      bucket: z.string(),
    })
  ),
  activePlan: z
    .object({
      basicNeedsReserveInr: z.number(),
      tiers: z.array(
        z.object({
          tier: z.number(),
          allocatedInr: z.number(),
          instruments: z.array(
            z.object({
              offeringId: z.string(),
              allocatedInr: z.number(),
            })
          ),
        })
      ),
    })
    .optional(),
  messages: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
    })
  ),
});

type ChatRequest = z.infer<typeof ChatRequestSchema>;

function detectSuggestedModification(
  latestUserMessage: string,
  hasActivePlan: boolean
): SuggestedModification | undefined {
  if (!hasActivePlan || !latestUserMessage) return undefined;
  const text = latestUserMessage.toLowerCase();

  if (text.includes('conserv') || text.includes('safer') || text.includes('less risk') || text.includes('protect')) {
    return { label: 'Switch to Conservative & Rebuild', action: 'SET_CONSERVATIVE' };
  }
  if (text.includes('higher growth') || text.includes('more growth') || text.includes('aggressive') || text.includes('upside')) {
    return { label: 'Enable Growth Boost & Rebuild', action: 'ENABLE_GROWTH_BOOST' };
  }
  if (text.includes('remove growth') || text.includes('no growth boost') || text.includes('steady')) {
    return { label: 'Keep Steady & Rebuild', action: 'DISABLE_GROWTH_BOOST' };
  }
  if (text.includes('balanced')) {
    return { label: 'Switch to Balanced & Rebuild', action: 'SET_BALANCED' };
  }
  if (text.includes('swap') || text.includes('replace') || text.includes('marketplace') || text.includes('other fund')) {
    return { label: 'Customize Instruments in Marketplace', action: 'OPEN_MARKETPLACE' };
  }
  return undefined;
}

function buildHeuristicReply(input: ChatRequest): {
  reply: string;
  mode: 'heuristic' | 'openrouter';
  readyToBuild: boolean;
  suggestedModification?: SuggestedModification;
} {
  const { profile, goals, activePlan, messages } = input;
  const userTurns = messages.filter((m) => m.role === 'user');
  const latest = userTurns[userTurns.length - 1]?.content ?? '';
  const suggestedModification = detectSuggestedModification(latest, Boolean(activePlan));

  if (activePlan) {
    if (suggestedModification) {
      return {
        reply: `Got it! I can update your plan accordingly (${suggestedModification.label}). Click the button below to apply this change and recompute your 3-tier allocation.`,
        mode: 'heuristic',
        readyToBuild: true,
        suggestedModification,
      };
    }
    return {
      reply:
        `Your current plan protects ₹${Math.round(activePlan.basicNeedsReserveInr).toLocaleString('en-IN')} in The Vault across ${activePlan.tiers.filter((t) => t.allocatedInr > 0).length} active tiers. ` +
        `Ask me to make it more conservative, enable a long-term growth boost, explain any tier, or swap instruments.`,
      mode: 'heuristic',
      readyToBuild: true,
    };
  }

  const expenses = profile.monthlyExpensesInr ?? 0;
  const monthsCovered =
    expenses > 0 ? Math.round((profile.existingSafeReservesInr / expenses) * 10) / 10 : null;

  if (userTurns.length === 0) {
    const bufferNote =
      monthsCovered !== null
        ? monthsCovered >= 6
          ? `Your safe savings cover roughly ${monthsCovered} months of household expenses, so your emergency cushion looks solid.`
          : `Your safe savings cover about ${monthsCovered} months of household expenses, so I will keep an extra safety cushion in The Vault before taking growth risk.`
        : `I see ₹${Math.round(profile.investableCapitalInr).toLocaleString('en-IN')} ready to invest across ${goals.length} goal${goals.length === 1 ? '' : 's'}.`;

    return {
      reply:
        `${bufferNote} Before I build your 3-tier roadmap, tell me two quick things: ` +
        `1) Do you have any dependents or big one-time expenses coming up in the next 12 months? ` +
        `2) Do you prefer steady monthly cash-flow or letting returns compound quietly for tax efficiency?`,
      mode: 'heuristic',
      readyToBuild: false,
    };
  }

  if (userTurns.length === 1) {
    return {
      reply:
        `Thanks for sharing that! One last check: are you comfortable with tax-efficient market-linked instruments (where eligible) over traditional FDs, or is there anything else I should factor in before generating your plan?`,
      mode: 'heuristic',
      readyToBuild: true,
    };
  }

  return {
    reply:
      `Everything is clear and factored in — your safety buffer, ${goals.length} goal timeline${goals.length === 1 ? '' : 's'}, and personal preferences are locked. Click "Build My ZeroInvest Plan" below whenever you're ready!`,
    mode: 'heuristic',
    readyToBuild: true,
  };
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = ChatRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid planner chat payload' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const apiKey = getOpenRouterApiKey();

    // Use OpenRouter API in both dev and prod whenever OPENROUTER_API_KEY is configured
    if (!apiKey) {
      return NextResponse.json(buildHeuristicReply(input));
    }

    const model = getOpenRouterModel();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const latestUserMsg =
      input.messages.filter((m) => m.role === 'user').slice(-1)[0]?.content ?? '';
    const suggestedModification = detectSuggestedModification(
      latestUserMsg,
      Boolean(input.activePlan)
    );

    try {
      const systemPrompt = input.activePlan
        ? 'You are ZeroInvest’s warm, jargon-free AI Planner assistant. ' +
          'The user has already generated their 3-tier financial plan and is asking questions or requesting modifications. ' +
          'Explain tier logic clearly, mention live NAV/MLD dip signals if relevant, remember MLDs are unavailable to NRIs, and keep replies concise (under 90 words) and jargon-free.'
        : 'You are ZeroInvest’s warm, jargon-free AI Planner assistant. ' +
          'The user has shared their basic finances and life goals. ' +
          'Ask 1-2 short, plain-English clarifying questions (e.g. dependents, next-12-month liquidity needs, steady income vs compounding preference) ' +
          'to complete their suitability assessment. Keep replies under 75 words, warm, and free of financial jargon.';

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://zeroinvest.in',
          'X-Title': 'ZeroInvest AI Planner Chat',
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          messages: [
            {
              role: 'system',
              content: systemPrompt,
            },
            {
              role: 'user',
              content: `User context: ${JSON.stringify({
                investableCapitalInr: input.profile.investableCapitalInr,
                existingSafeReservesInr: input.profile.existingSafeReservesInr,
                monthlyInvestableInr: input.profile.monthlyInvestableInr,
                monthlyExpensesInr: input.profile.monthlyExpensesInr ?? 0,
                riskComfort: input.profile.riskComfort,
                isNri: input.profile.isNri,
                isAccredited: input.profile.isAccredited,
                goals: input.goals.map((g) => ({
                  title: g.title,
                  costTodayInr: g.costTodayInr,
                  targetYear: g.targetYear,
                })),
                activePlan: input.activePlan ?? null,
              })}`,
            },
            ...input.messages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
          ],
        }),
      });

      if (!response.ok) {
        return NextResponse.json(buildHeuristicReply(input));
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const aiText = data.choices?.[0]?.message?.content?.trim();
      if (!aiText) {
        return NextResponse.json(buildHeuristicReply(input));
      }

      return NextResponse.json({
        reply: aiText,
        mode: 'openrouter' as const,
        readyToBuild: input.messages.filter((m) => m.role === 'user').length >= 1,
        ...(suggestedModification ? { suggestedModification } : {}),
      });
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return NextResponse.json(
      { error: 'Unable to process planner chat right now' },
      { status: 500 }
    );
  }
}

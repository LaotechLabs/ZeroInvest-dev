import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { InstrumentTypeSchema } from '@/contracts/domain';
import { getOpenRouterApiKey, getOpenRouterModel } from '@/server/env';

const PlanChangesSchema = z.object({
  summaryBullets: z.array(z.string()).default([]),
  riskComfort: z.enum(['CONSERVATIVE', 'BALANCED', 'GROWTH']).optional(),
  allowTier3Acceleration: z.boolean().optional(),
  tier3AccelerationCapPct: z.number().min(0.1).max(0.5).optional(),
  addPreferredOfferingIds: z.array(z.string()).optional(),
  addPreferredInstrumentTypes: z.array(InstrumentTypeSchema).optional(),
  addPreferredPartners: z.array(z.string()).optional(),
  clearPreferences: z.boolean().optional(),
});

export type AiPlanChanges = z.infer<typeof PlanChangesSchema>;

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
  postPlanQueryCount: z.number().int().nonnegative().optional(),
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
  catalogSummary: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        partner: z.string(),
        tier: z.number(),
        instrumentType: InstrumentTypeSchema,
        minTicket: z.number(),
        isSocialImpact: z.boolean(),
        isDipOpportunity: z.boolean().optional(),
      })
    )
    .optional(),
  messages: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
    })
  ),
});

type ChatRequest = z.infer<typeof ChatRequestSchema>;

function detectPlanChanges(input: ChatRequest): AiPlanChanges | undefined {
  if (!input.activePlan) return undefined;
  const latest = input.messages.filter((m) => m.role === 'user').slice(-1)[0]?.content ?? '';
  const text = latest.toLowerCase();
  if (!text) return undefined;

  const changes: AiPlanChanges = { summaryBullets: [] };
  let touched = false;

  if (
    text.includes('conserv') ||
    text.includes('safer') ||
    text.includes('less risk') ||
    text.includes('protect') ||
    text.includes('more in vault') ||
    text.includes('more in tier 1')
  ) {
    changes.riskComfort = 'CONSERVATIVE';
    changes.allowTier3Acceleration = false;
    changes.summaryBullets.push(
      'Shifted your comfort level to Steady & Predictable and kept money closer to your Safety Cushion.'
    );
    touched = true;
  } else if (
    text.includes('higher growth') ||
    text.includes('more growth') ||
    text.includes('aggressive') ||
    text.includes('upside') ||
    text.includes('more in tier 3')
  ) {
    changes.riskComfort = 'GROWTH';
    changes.allowTier3Acceleration = true;
    changes.tier3AccelerationCapPct = 0.25;
    changes.summaryBullets.push(
      'Enabled up to 25% allocation in higher long-term growth ideas and updated your risk comfort to Growth-Focused.'
    );
    touched = true;
  } else if (text.includes('balanced')) {
    changes.riskComfort = 'BALANCED';
    changes.summaryBullets.push('Updated your comfort level to Balanced.');
    touched = true;
  }

  if (text.includes('remove growth') || text.includes('no growth boost') || text.includes('stop growth')) {
    changes.allowTier3Acceleration = false;
    changes.summaryBullets.push('Turned off the higher-risk growth slice to keep allocations steady.');
    touched = true;
  }

  const catalog = input.catalogSummary ?? [];
  if (text.includes('social impact') || text.includes('northern arc')) {
    const type: z.infer<typeof InstrumentTypeSchema> = 'SOCIAL_IMPACT_DEBT';
    changes.addPreferredInstrumentTypes = [
      ...(changes.addPreferredInstrumentTypes ?? []),
      type,
    ];
    changes.summaryBullets.push(
      'Selected Social Impact fixed-income options from the Marketplace so inclusive credit is prioritized.'
    );
    touched = true;
  }
  if (text.includes('mutual fund') || text.includes('mf')) {
    changes.addPreferredInstrumentTypes = [
      ...(changes.addPreferredInstrumentTypes ?? []),
      'MUTUAL_FUND',
    ];
    changes.summaryBullets.push('Selected Mutual Funds from the Marketplace for liquid, low-minimum access.');
    touched = true;
  }
  if (text.includes('gold') || text.includes('silver') || text.includes('commodity') || text.includes('etf')) {
    changes.addPreferredInstrumentTypes = [
      ...(changes.addPreferredInstrumentTypes ?? []),
      'COMMODITIES',
    ];
    changes.summaryBullets.push('Added Gold & Silver ETFs from the Marketplace as a safety hedge.');
    touched = true;
  }
  if (text.includes('dip') || text.includes('mld')) {
    const dipMatch = catalog.find((c) => c.isDipOpportunity && (!input.profile.isNri || !c.instrumentType.includes('MLD')));
    if (dipMatch) {
      changes.addPreferredOfferingIds = [dipMatch.id];
      changes.summaryBullets.push(`Selected "${dipMatch.name}" from the Marketplace to take advantage of its dip entry.`);
      touched = true;
    }
  }
  if (text.includes('clear preference') || text.includes('reset preference')) {
    changes.clearPreferences = true;
    changes.summaryBullets.push('Cleared saved Marketplace overrides back to standard rules.');
    touched = true;
  }

  return touched ? changes : undefined;
}

function buildHeuristicReply(input: ChatRequest): {
  reply: string;
  mode: 'heuristic' | 'openrouter';
  readyToBuild: boolean;
  planChanges?: AiPlanChanges;
} {
  const { profile, goals, activePlan, messages } = input;
  const userTurns = messages.filter((m) => m.role === 'user');
  const planChanges = detectPlanChanges(input);

  if (activePlan) {
    if (planChanges) {
      return {
        reply:
          `Done! I updated your plan right away based on what you asked for. Here is what I changed:\n• ${planChanges.summaryBullets.join('\n• ')}\n` +
          `Your buckets and safety cushion have been recalculated above—take a look and let me know if you'd like any further adjustments.`,
        mode: 'heuristic',
        readyToBuild: true,
        planChanges,
      };
    }
    return {
      reply:
        `Your current plan keeps ₹${Math.round(activePlan.basicNeedsReserveInr).toLocaleString('en-IN')} set aside in your Safety Cushion (so everyday bills and emergencies are protected) and spreads the rest across ${activePlan.tiers.filter((t) => t.allocatedInr > 0).length} active buckets based on when you need the money. ` +
        `You can ask me to make your plan safer, pick Mutual Funds, Social Impact, or Gold ETFs from the Marketplace, or shift money toward higher long-term growth—and I will update the plan for you automatically.`,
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
          ? `Your existing safe savings cover roughly ${monthsCovered} months of household expenses, which means your emergency cushion is in great shape and your new investments don't have to sit idle.`
          : `Your existing safe savings currently cover about ${monthsCovered} months of household expenses. To keep you safe from surprises, I will set aside a little extra emergency cushion first before putting money into longer-term growth.`
        : `I see ₹${Math.round(profile.investableCapitalInr).toLocaleString('en-IN')} ready to invest across ${goals.length} goal${goals.length === 1 ? '' : 's'}.`;

    return {
      reply:
        `${bufferNote} Before I put your roadmap together, could you share two quick things in your own words? ` +
        `1) Do you have family members depending on your income, or any big one-time expenses coming up in the next 12 months (like a wedding, home deposit, or school fees) that you'll need cash on hand for? ` +
        `2) Do you prefer receiving regular monthly payouts, or letting your returns stay invested and grow quietly over time?`,
      mode: 'heuristic',
      readyToBuild: false,
    };
  }

  if (userTurns.length >= 5) {
    return {
      reply:
        `Thank you for sharing all of those details—I now have complete clarity on your goals, safety cushion, and comfort level. I'm building your personalised ZeroInvest plan now!`,
      mode: 'heuristic',
      readyToBuild: true,
    };
  }

  if (userTurns.length === 1) {
    const firstMsg = userTurns[0]?.content.toLowerCase() ?? '';
    const answeredBoth =
      (firstMsg.includes('dependent') ||
        firstMsg.includes('family') ||
        firstMsg.includes('no') ||
        firstMsg.includes('expense') ||
        firstMsg.includes('liquid')) &&
      (firstMsg.includes('payout') ||
        firstMsg.includes('grow') ||
        firstMsg.includes('steady') ||
        firstMsg.includes('compound') ||
        firstMsg.includes('tax'));
    if (answeredBoth) {
      return {
        reply:
          `That covers everything I needed—thank you! I have clarity on your family needs, near-term cash, and growth preference, so I'm building your personalised ZeroInvest plan now.`,
        mode: 'heuristic',
        readyToBuild: true,
      };
    }
    return {
      reply:
        `Thanks for sharing that—it really helps me tailor your safety cushion and timelines so you're never forced to sell an investment early. ` +
        `One last question: instead of keeping everything in traditional bank fixed deposits (where interest is taxed every year), are you open to simple, safety-first options that grow steadily and defer tax until you withdraw?`,
      mode: 'heuristic',
      readyToBuild: false,
    };
  }

  return {
    reply:
      `Everything makes complete sense—I've factored in your emergency cushion, your ${goals.length} goal timeline${goals.length === 1 ? '' : 's'}, and your personal comfort preferences. I'm building your personalised ZeroInvest plan now!`,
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
    if (input.activePlan && (input.postPlanQueryCount ?? 0) > 5) {
      return NextResponse.json(
        { error: 'Post-plan AI Planner chat limit (5 queries) reached for this plan.' },
        { status: 429 }
      );
    }
    const apiKey = getOpenRouterApiKey();

    if (!apiKey) {
      return NextResponse.json(buildHeuristicReply(input));
    }

    const model = getOpenRouterModel();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const heuristicChanges = detectPlanChanges(input);

    try {
      const isPostPlan = Boolean(input.activePlan);
      const userTurnsCount = input.messages.filter((m) => m.role === 'user').length;
      const systemPrompt = isPostPlan
        ? 'You are ZeroInvest’s warm, patient AI financial guide speaking to someone who is brand new to investing. ' +
          'The user already has an investment plan and may ask questions OR ask you to modify the plan (for example: pick investments or categories from the marketplace, make it safer, or shift money into growth). ' +
          'Return STRICT JSON ONLY: {"reply": string, "planChanges": {"summaryBullets": string[], "riskComfort"?: "CONSERVATIVE"|"BALANCED"|"GROWTH", "allowTier3Acceleration"?: boolean, "tier3AccelerationCapPct"?: number, "addPreferredOfferingIds"?: string[], "addPreferredInstrumentTypes"?: string[], "addPreferredPartners"?: string[], "clearPreferences"?: boolean} | null}. ' +
          'If the user asks for changes, populate planChanges using ONLY valid offering ids/types/partners from catalogSummary (remember: never pick PP_MLD or SINGLE_STOCK_MLD if isNri is true), AND write "reply" in simple, beginner-friendly English (90-140 words) explaining clearly what you changed and why. If it is just a question, set planChanges to null.'
        : 'You are ZeroInvest’s warm, patient AI financial guide speaking to someone who is brand new to investing. ' +
          'The user has shared their basic savings and life goals. ' +
          'Return STRICT JSON ONLY: {"reply": string, "hasFoundationalClarity": boolean}. ' +
          'In "reply" (80-120 words, zero unexplained jargon): if this is the opening message (0 user turns), explain what you noticed about their safety cushion and ask 1-2 clear questions (dependents, cash needed in the next 12 months, monthly payouts vs quiet compounding). ' +
          'Once the user has answered enough to give you foundational clarity on those points (or if userTurns >= 5), set "hasFoundationalClarity": true and warmly tell them you have everything you need and are building their personalised plan now.';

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
          response_format: { type: 'json_object' },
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
                catalogSummary: input.catalogSummary?.slice(0, 35) ?? [],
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

      if (isPostPlan) {
        try {
          const parsedJson = JSON.parse(aiText) as {
            reply?: string;
            planChanges?: unknown;
          };
          const validatedChanges = parsedJson.planChanges
            ? PlanChangesSchema.safeParse(parsedJson.planChanges)
            : null;
          const resolvedChanges = validatedChanges?.success
            ? validatedChanges.data
            : heuristicChanges;

          return NextResponse.json({
            reply: parsedJson.reply?.trim() || aiText,
            mode: 'openrouter' as const,
            readyToBuild: true,
            ...(resolvedChanges ? { planChanges: resolvedChanges } : {}),
          });
        } catch {
          return NextResponse.json({
            reply: aiText,
            mode: 'openrouter' as const,
            readyToBuild: true,
            ...(heuristicChanges ? { planChanges: heuristicChanges } : {}),
          });
        }
      }

      try {
        const parsedPre = JSON.parse(aiText) as {
          reply?: string;
          hasFoundationalClarity?: boolean;
        };
        const ready =
          userTurnsCount >= 5 ||
          (userTurnsCount >= 1 && Boolean(parsedPre.hasFoundationalClarity));
        return NextResponse.json({
          reply: parsedPre.reply?.trim() || aiText,
          mode: 'openrouter' as const,
          readyToBuild: ready,
        });
      } catch {
        return NextResponse.json({
          reply: aiText,
          mode: 'openrouter' as const,
          readyToBuild: userTurnsCount >= 5 || userTurnsCount >= 2,
        });
      }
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

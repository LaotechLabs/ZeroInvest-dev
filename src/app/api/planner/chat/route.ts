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
        reply:
          `Got it! I can update your plan right away (${suggestedModification.label}). ` +
          `That way your money mix matches what feels most comfortable for you—whether that means keeping more cash in safe, easy-to-access savings or aiming for higher long-term growth. ` +
          `Click the button below to apply this change and refresh your plan.`,
        mode: 'heuristic',
        readyToBuild: true,
        suggestedModification,
      };
    }
    return {
      reply:
        `Your current plan keeps ₹${Math.round(activePlan.basicNeedsReserveInr).toLocaleString('en-IN')} set aside in your Safety Cushion (so everyday bills and emergencies are protected) and spreads the rest across ${activePlan.tiers.filter((t) => t.allocatedInr > 0).length} active buckets based on when you need the money. ` +
        `Feel free to ask me why any specific investment was picked, what a lock-in period means, or tell me if you want your plan to feel safer or aim for higher long-term growth.`,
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

  if (userTurns.length === 1) {
    return {
      reply:
        `Thanks for sharing that—it really helps me tailor your safety cushion and timelines so you're never forced to sell an investment early. ` +
        `One last question: instead of keeping everything in traditional bank fixed deposits (where interest is taxed every year), are you open to simple, safety-first options that grow steadily and defer tax until you withdraw? If there's anything else on your mind, let me know!`,
      mode: 'heuristic',
      readyToBuild: true,
    };
  }

  return {
    reply:
      `Everything makes complete sense—I've factored in your emergency cushion, your ${goals.length} goal timeline${goals.length === 1 ? '' : 's'}, and your personal comfort preferences. ` +
      `Click "Build My ZeroInvest Plan" below whenever you're ready, and I'll lay out your step-by-step roadmap in plain English.`,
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
        ? 'You are ZeroInvest’s warm, patient AI financial guide speaking to someone who is brand new to investing. ' +
          'The user has already generated their investment plan and is asking questions or requesting changes. ' +
          'Never use unexplained finance jargon or acronyms (if you mention something like an MLD, lock-in, or NAV, briefly explain what it means in everyday words). ' +
          'Elaborate clearly (around 80-130 words) so the user understands *why* each bucket or change works for their life goals. Remember that market-linked debentures (MLDs) are unavailable to NRIs.'
        : 'You are ZeroInvest’s warm, patient AI financial guide speaking to someone who is brand new to investing. ' +
          'The user has shared their basic savings and life goals. ' +
          'Explain briefly what you noticed about their safety cushion and ask 1-2 clear, everyday-English questions (such as family dependents, cash needed in the next 12 months, or whether they prefer monthly payouts vs letting savings grow quietly). ' +
          'Avoid financial jargon and elaborate warmly (around 80-120 words) so a complete beginner feels confident.';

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

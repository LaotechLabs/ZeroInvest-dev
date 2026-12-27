import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getOpenRouterApiKey, getOpenRouterModel, isOpenRouterDevMode } from '@/server/env';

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
  messages: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
    })
  ),
});

type ChatRequest = z.infer<typeof ChatRequestSchema>;

function buildHeuristicReply(input: ChatRequest): {
  reply: string;
  mode: 'heuristic' | 'openrouter';
  readyToBuild: boolean;
} {
  const { profile, goals, messages } = input;
  const userTurns = messages.filter((m) => m.role === 'user');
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

  const latest = userTurns[userTurns.length - 1]?.content.toLowerCase() ?? '';
  const mentionsLiquidity =
    latest.includes('liquid') ||
    latest.includes('12 month') ||
    latest.includes('6 month') ||
    latest.includes('expense') ||
    latest.includes('wedding') ||
    latest.includes('medical');
  const mentionsDependents =
    latest.includes('dependent') ||
    latest.includes('kid') ||
    latest.includes('child') ||
    latest.includes('parent') ||
    latest.includes('family');

  if (userTurns.length === 1) {
    const tailoredFollowUp = mentionsLiquidity
      ? 'Got it — I will prioritize liquid instruments in The Vault for your near-term needs so you never have to break long-term investments early.'
      : mentionsDependents
        ? 'Noted — with family responsibilities in mind, I will keep your safety foundation rock-solid before sizing long-term growth.'
        : 'Thanks for sharing that! That gives me a clear picture of your comfort zone.';

    return {
      reply:
        `${tailoredFollowUp} One last check: are you comfortable with tax-efficient market-linked instruments (where eligible) over traditional FDs, or is there anything else I should factor in before generating your plan?`,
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

    if (isOpenRouterDevMode() || !apiKey) {
      return NextResponse.json(buildHeuristicReply(input));
    }

    const model = getOpenRouterModel();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://zeroinvest.in',
          'X-Title': 'ZeroInvest AI Planner Assessment',
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          messages: [
            {
              role: 'system',
              content:
                'You are ZeroInvest’s warm, jargon-free AI Planner assistant. ' +
                'The user has shared their basic finances and life goals. ' +
                'Ask 1-2 short, plain-English clarifying questions (e.g. dependents, next-12-month liquidity needs, steady income vs compounding preference) ' +
                'to complete their suitability assessment. Keep replies under 70 words, warm, and free of financial jargon.',
            },
            {
              role: 'user',
              content: `User context: ${JSON.stringify({
                investableCapitalInr: input.profile.investableCapitalInr,
                existingSafeReservesInr: input.profile.existingSafeReservesInr,
                monthlyInvestableInr: input.profile.monthlyInvestableInr,
                monthlyExpensesInr: input.profile.monthlyExpensesInr ?? 0,
                riskComfort: input.profile.riskComfort,
                goalsCount: input.goals.length,
                goals: input.goals.map((g) => ({
                  title: g.title,
                  targetYear: g.targetYear,
                })),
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

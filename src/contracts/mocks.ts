import {
  AdminToggleOfferingRequest,
  ComputePlanRequest,
  ComputePlanResponse,
  CreateRepresentativeRequest,
  CurrentPlanResponse,
  OfferingsQuery,
  OfferingsResponse,
  PlatformApiClient,
  RepresentativesResponse,
  SharedReportResponse,
  UpdatePlatformSettingsRequest,
  UpdateReportShareRequest,
  UpdateRepresentativeRequest,
} from './api';
import {
  AuthUserSession,
  LifeGoal,
  Offering,
  PlatformSettings,
  ReportShareConfig,
  Representative,
  TIER_META,
  TierAllocation,
  TierId,
  UserFinanceProfile,
  UserPreferences,
  ZeroInvestPlan,
} from './domain';
import { PlatformError } from './errors';

/**
 * Wave 0 Seeded Offerings Catalog & In-Memory / HTTP Platform Client
 * Includes every product from ZeroInvest_Offerings_Pitch_Deck.pdf,
 * Northern Arc Social Impact Priority funds, and Centricity / NJ Mutual Funds across Tiers 1–3.
 */

export const GUEST_PREFERENCES_STORAGE_KEY = 'zeroinvest.guest_preferences.v1';
export const MOCK_SESSION_STORAGE_KEY = 'zeroinvest.mock_session.v1';

export const SEED_OFFERINGS: Offering[] = [
  // =========================================================================
  // TIER 1 — THE VAULT (Zero / Lowest Risk · Protect My Foundation)
  // =========================================================================
  {
    id: 'abans-mld-series-175',
    name: 'Abans Dual Advantage PP-MLD (Series 175)',
    partner: 'Abans',
    tier: 1,
    instrumentType: 'PP_MLD',
    currency: 'INR',
    minTicket: 100000,
    expectedReturnMin: 0.0653,
    expectedReturnMax: 0.1596,
    historicalReturns: {},
    lockinMonths: 18,
    liquidityNote: '18-month maturity; principal-protected +10.0% absolute floor at maturity.',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'Zero ongoing management fee; payoff net at maturity',
    taxSummary: 'Taxed per applicable MLD / listed-unlisted NCD provisions at redemption',
    isMldPreferred: true,
    isSocialImpact: false,
    subCategory: 'Principal-Protected Dual Advantage MLD',
    strategyThesis:
      'Heads you win, tails you still keep a +10.0% absolute floor (6.53% CAGR) — scaling up to 15.96% CAGR if Nifty 50 gains 10%–25% over 18 months.',
    returnMetric: 'Payoff CAGR',
    pros: ['100% principal protected + 10% floor', 'Accessible from ₹1 Lakh', 'Up to 15.96% CAGR upside'],
    risks: ['18-month lock-in to maturity', 'Subject to Abans Finance issuer credit'],
    asOfDate: '2026-12-04',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 9) & Abans Term Sheet',
    isActive: true,
  },
  {
    id: 'abans-mld-series-173',
    name: 'Abans Dual Advantage PP-MLD (Series 173)',
    partner: 'Abans',
    tier: 1,
    instrumentType: 'PP_MLD',
    currency: 'INR',
    minTicket: 100000,
    expectedReturnMin: 0.0613,
    expectedReturnMax: 0.1494,
    historicalReturns: {},
    lockinMonths: 19,
    liquidityNote: '19-month maturity; built-in +10.0% absolute floor.',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'Built into structured payoff; nil annual fee',
    taxSummary: 'Taxed at maturity redemption under debt/MLD rules',
    isMldPreferred: true,
    isSocialImpact: false,
    subCategory: 'Principal-Protected Dual Advantage MLD',
    strategyThesis:
      '19-month principal-protected structure locking a +10.0% absolute minimum payoff while capturing Nifty 50 upside up to 14.94% CAGR.',
    returnMetric: 'Payoff CAGR',
    asOfDate: '2026-10-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 9)',
    isActive: true,
  },
  {
    id: 'abans-mld-series-169',
    name: 'Abans Fixed Income PP-MLD (Series 169)',
    partner: 'Abans',
    tier: 1,
    instrumentType: 'PP_MLD',
    currency: 'INR',
    minTicket: 100000,
    expectedReturnMin: 0.0988,
    expectedReturnMax: 0.0988,
    historicalReturns: {},
    lockinMonths: 15,
    liquidityNote: '15-month fixed maturity; +12.55% absolute payoff (9.88% annualized).',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'Nil management fee; contractual payoff',
    taxSummary: 'Taxed at maturity redemption',
    isMldPreferred: true,
    isSocialImpact: false,
    subCategory: 'G-Sec Linked Principal-Protected MLD',
    strategyThesis:
      'Short 15-month G-Sec linked PP-MLD paying +12.55% absolute (9.88% annualized) unless benchmark G-Sec drops >75% at maturity.',
    returnMetric: 'Payoff CAGR',
    asOfDate: '2026-09-08',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 9)',
    isActive: true,
  },
  {
    id: 'neo-equalizer-x-mld',
    name: 'Neo Equalizer X PP-MLD (via Centricity)',
    partner: 'Neo',
    tier: 1,
    instrumentType: 'PP_MLD',
    currency: 'INR',
    minTicket: 100000,
    expectedReturnMin: 0.083,
    expectedReturnMax: 0.121,
    historicalReturns: {},
    lockinMonths: 28,
    liquidityNote: '27.5-month tenure; +20% absolute floor (8.3% IRR) up to +30% (12.1% IRR).',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'Structured net payoff; nil annual fee',
    taxSummary: 'Taxed at maturity redemption',
    isMldPreferred: true,
    isSocialImpact: false,
    subCategory: 'Principal-Protected Structured MLD',
    strategyThesis:
      'Locks a +20.0% absolute floor (8.3% IRR) regardless of equity dips, stepping up to +30.0% absolute (12.1% IRR) if Nifty rises ≥20%.',
    returnMetric: 'Payoff IRR',
    asOfDate: '2026-12-01',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 9) · Centricity',
    isActive: true,
  },
  {
    id: 'northern-arc-money-market-alpha-fund',
    name: 'Northern Arc Money Market Alpha Fund',
    partner: 'Northern Arc',
    tier: 1,
    instrumentType: 'SOCIAL_IMPACT_DEBT',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.0905,
    expectedReturnMax: 0.0987,
    historicalReturns: { y1: 9.18, si: 9.05 },
    lockinMonths: 1,
    liquidityNote: '25-day initial lock-in, then smooth monthly liquidity windows.',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'Institutional Cat III Debt AIF class fee (~0.75% p.a.)',
    taxSummary: 'Fund-level Cat III AIF taxation; clean post-tax NAV distributions',
    isMldPreferred: false,
    isSocialImpact: true,
    aumCr: 775,
    subCategory: 'Cat III Open-Ended Social Impact Debt AIF',
    strategyThesis:
      'Zero defaults since Jan 2019 across ₹775 Cr+ AUM — channels institutional treasury capital into inclusive credit & financial inclusion originators with zero MTM drama.',
    returnMetric: 'Ann. Rolling',
    pros: ['Zero defaults since Jan 2019', 'Social Impact Priority — inclusive finance', '25-day lock-in'],
    risks: ['₹1 Crore SEBI AIF minimum ticket'],
    asOfDate: '2026-11-30',
    verifiedSource: 'Northern Arc Factsheet & ZeroInvest Pitch Deck (Slide 10)',
    isActive: true,
  },
  {
    id: 'dezerv-dynamic-debt-pms',
    name: 'Dezerv Dynamic Debt PMS',
    partner: 'Dezerv',
    tier: 1,
    instrumentType: 'DEBT_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.095,
    expectedReturnMax: 0.1025,
    historicalReturns: { y1: 9.31, y3: 10.25, si: 9.88 },
    lockinMonths: 0,
    liquidityNote: 'No lock-in — your corporate bond portfolio stays reachable.',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'SEBI PMS net-of-fees reporting (~0.50%–0.75% fixed)',
    taxSummary: 'Investor-level bond coupon & capital gains taxation',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 444,
    subCategory: 'High-Grade Corporate Bond PMS',
    strategyThesis:
      'High-grade A+ to AA+ corporate bond portfolio (1.29-year short duration, 9.79%–10.04% YTM) engineered so safe money never sits idle.',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-11-30',
    verifiedSource: 'Dezerv Drive Report & ZeroInvest Pitch Deck (Slide 10)',
    isActive: true,
  },
  {
    id: 'neo-yield-enhancer-pms',
    name: 'Neo Yield Enhancer Short-Term PMS (via Centricity)',
    partner: 'Neo',
    tier: 1,
    instrumentType: 'DEBT_PMS_AIF',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.115,
    expectedReturnMax: 0.123,
    historicalReturns: { y1: 11.52, si: 12.29 },
    lockinMonths: 3,
    liquidityNote: '3-month initial lock-in; optional 2% quarterly cash payout.',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'Institutional PMS fee structure; net TWRR reported',
    taxSummary: 'Investor-level PMS debt taxation',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 2300,
    subCategory: 'Short-Term Institutional Credit PMS',
    strategyThesis:
      '₹2,300 Cr short-duration institutional credit strategy beating bank FDs by 400–500 bps with optional quarterly income.',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 10) · Centricity',
    isActive: true,
  },
  {
    id: 'jioblackrock-prism-hybrid-long-short-sif',
    name: 'JioBlackRock Prism Hybrid Long-Short SIF',
    partner: 'JioBlackRock',
    tier: 1,
    instrumentType: 'SIF',
    currency: 'INR',
    minTicket: 1000000,
    expectedReturnMin: 0.084,
    expectedReturnMax: 0.1,
    historicalReturns: { si: 9.94 },
    lockinMonths: 0,
    liquidityNote: 'Twice-weekly redemptions (Mon & Wed), nil exit load; ₹1L min for accredited investors.',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'Direct SIF low expense structure',
    taxSummary: '12.5% LTCG (>12 months) — dramatically outpaces 30% slab-taxed FDs',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 743.6,
    subCategory: 'Hybrid Long-Short Specialised Investment Fund',
    strategyThesis:
      'FD-like calm (0.05 portfolio beta, 8.40% debt YTM) paired with equity-style 12.5% LTCG tax efficiency.',
    returnMetric: 'Ann. NAV',
    asOfDate: '2026-11-30',
    verifiedSource: 'JioBlackRock Official Factsheet & Pitch Deck (Slide 11)',
    isActive: true,
  },
  {
    id: 'dezerv-csif-curated-portfolio',
    name: 'Dezerv cSIF Curated Portfolio PMS',
    partner: 'Dezerv',
    tier: 1,
    instrumentType: 'SIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.08,
    expectedReturnMax: 0.105,
    historicalReturns: { si: 3.56 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended multi-SIF PMS (70% SIF · 20% Arbitrage · 9% DAA).',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'Curated multi-manager PMS fee',
    taxSummary: '12.5% LTCG tax edge across underlying SIF & arbitrage sleeves',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Curated Multi-SIF PMS',
    strategyThesis:
      'Hands-free basket blending India’s top Specialised Investment Funds, arbitrage, and dynamic asset allocation.',
    returnMetric: 'TWRR (Abs <1Y)',
    asOfDate: '2026-11-30',
    verifiedSource: 'Dezerv Drive Report & ZeroInvest Pitch Deck (Slide 11)',
    isActive: true,
  },
  // Tier 1 Mutual Funds (< ₹1 Lakh entry via Centricity & NJ)
  {
    id: 'mf-hdfc-liquid-fund-centricity-nj',
    name: 'HDFC Liquid Fund — Growth (Centricity & NJ)',
    partner: 'HDFC Mutual Fund',
    tier: 1,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 5000,
    expectedReturnMin: 0.068,
    expectedReturnMax: 0.074,
    historicalReturns: { y1: 7.21, y3: 6.95, y5: 5.88, si: 6.85 },
    lockinMonths: 0,
    liquidityNote: 'T+1 instant bank liquidity; zero lock-in after 7-day graded exit load.',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'TER ~0.20%–0.30%',
    taxSummary: 'Debt MF slab-rate capital gains only upon redemption (deferred vs annual FD TDS)',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'BOTH',
    amfiSchemeCode: '119091',
    latestNav: 4982.4125,
    subCategory: 'Liquid Mutual Fund',
    strategyThesis:
      'Start your Vault from just ₹5,000 — parks emergency & Basic Needs reserves in 91-day T-bills and AAA commercial paper.',
    returnMetric: 'CAGR',
    asOfDate: '2026-12-18',
    verifiedSource: 'Partners Data (Centricity & NJ Approved MF List) + AMFI NAV',
    isActive: true,
  },
  {
    id: 'mf-kotak-equity-arbitrage-nj-centricity',
    name: 'Kotak Equity Arbitrage Fund — Growth (Centricity & NJ)',
    partner: 'Kotak Mutual Fund',
    tier: 1,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 5000,
    expectedReturnMin: 0.072,
    expectedReturnMax: 0.082,
    historicalReturns: { y1: 7.64, y3: 7.51, y5: 6.48, si: 7.12 },
    lockinMonths: 0,
    liquidityNote: 'Nil lock-in; 0.25% exit load only within 30 days.',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'TER ~0.42%–0.98%',
    taxSummary: 'Equity-taxed (12.5% LTCG >12M with ₹1.25L annual exemption) — huge upgrade over 30%-taxed FDs!',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'BOTH',
    amfiSchemeCode: '119771',
    latestNav: 37.845,
    subCategory: 'Arbitrage Mutual Fund',
    strategyThesis:
      'Captures hedged cash-futures spreads with zero directional stock risk while enjoying equity taxation — ideal below ₹1 Lakh.',
    returnMetric: 'CAGR',
    asOfDate: '2026-12-18',
    verifiedSource: 'Partners Data (Centricity & NJ Approved MF List) + AMFI NAV',
    isActive: true,
  },
  {
    id: 'mf-icici-short-term-fund-centricity',
    name: 'ICICI Prudential Short Term Fund — Growth (Centricity)',
    partner: 'ICICI Prudential MF',
    tier: 1,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 5000,
    expectedReturnMin: 0.076,
    expectedReturnMax: 0.086,
    historicalReturns: { y1: 8.12, y3: 7.78, y5: 6.94, si: 7.89 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended short-duration debt fund; nil exit load.',
    riskLevel: 'ZERO_LOWEST',
    feeSummary: 'TER ~0.45%–1.05%',
    taxSummary: 'Taxed at slab only when redeemed',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'CENTRICITY',
    amfiSchemeCode: '120594',
    latestNav: 59.312,
    subCategory: 'Short Duration Debt Mutual Fund',
    strategyThesis:
      '1–3 year sovereign & AAA corporate bond accrual for short-horizon foundation goals below ₹1 Lakh.',
    returnMetric: 'CAGR',
    asOfDate: '2026-12-18',
    verifiedSource: 'Partners Data (Centricity MF Reckoner) + AMFI NAV',
    isActive: true,
  },

  // =========================================================================
  // TIER 2 — STEADY CRUISE (Near-Zero Risk & Performing Credit · 10%–15%+)
  // =========================================================================
  {
    id: 'abans-mld-series-174-nifty-maximizer',
    name: 'Abans Nifty Maximiser 150% PP-MLD (Series 174)',
    partner: 'Abans',
    tier: 2,
    instrumentType: 'PP_MLD',
    currency: 'INR',
    minTicket: 100000,
    expectedReturnMin: 0.1,
    expectedReturnMax: 0.2003,
    historicalReturns: {},
    lockinMonths: 24,
    liquidityNote: '24-month tenure; 100% principal floor even if Nifty drops −20%.',
    riskLevel: 'NEAR_ZERO',
    feeSummary: 'Zero annual management fee; 1.5x Nifty participation up to +45% abs',
    taxSummary: 'Taxed at maturity redemption',
    isMldPreferred: true,
    isSocialImpact: false,
    subCategory: 'Principal-Protected Index Booster MLD',
    strategyThesis:
      'Ride 1.5x of Nifty 50’s rally (up to +45% absolute / 20.03% CAGR over 24 months) with a 100% principal safety floor underneath.',
    returnMetric: 'Payoff CAGR',
    pros: ['150% Nifty participation', '100% principal floor', 'Accessible from ₹1 Lakh'],
    risks: ['24-month lock-in; domestic resident investors only'],
    asOfDate: '2026-11-23',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 14) & Abans Term Sheet',
    isActive: true,
  },
  {
    id: 'northern-arc-diversified-debt-fund',
    name: 'Northern Arc Diversified Debt Fund',
    partner: 'Northern Arc',
    tier: 2,
    instrumentType: 'PERFORMING_CREDIT',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.145,
    expectedReturnMax: 0.16,
    historicalReturns: {},
    lockinMonths: 48,
    liquidityNote: 'Close-ended CARE AA (SO) rated Cat II AIF with regular quarterly cash distributions.',
    riskLevel: 'MODERATE_CREDIT',
    feeSummary: 'Institutional Cat II AIF structure with 5% sponsor first-loss layer',
    taxSummary: 'Cat II AIF pass-through taxation to investors',
    isMldPreferred: false,
    isSocialImpact: true,
    subCategory: 'CARE AA (SO) Social Impact Performing Credit AIF',
    strategyThesis:
      'CARE AA (SO) structured credit with a 5% Sponsor Capital Preservation airbag — funding granular MSME & livelihood originators at ~16% target gross IRR.',
    returnMetric: 'XIRR / Target IRR',
    pros: ['CARE AA (SO) rated + 5% Sponsor airbag', 'Social Impact Priority', '~16% Target Gross IRR'],
    risks: ['Close-ended multi-year AIF tenure; ₹1 Cr minimum'],
    asOfDate: '2026-11-30',
    verifiedSource: 'Northern Arc Deck & ZeroInvest Pitch Deck (Slide 15)',
    isActive: true,
  },
  {
    id: 'northern-arc-savings-plus-fund',
    name: 'Northern Arc Savings Plus Fund',
    partner: 'Northern Arc',
    tier: 2,
    instrumentType: 'SOCIAL_IMPACT_DEBT',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.135,
    expectedReturnMax: 0.14,
    historicalReturns: {},
    lockinMonths: 24,
    liquidityNote: '24-month lock-in, followed by smooth monthly redemption windows.',
    riskLevel: 'MODERATE_CREDIT',
    feeSummary: 'Open-ended Cat III Credit AIF fee class',
    taxSummary: 'Fund-level Cat III AIF tax discharge',
    isMldPreferred: false,
    isSocialImpact: true,
    subCategory: 'Cat III Open-Ended Social Impact Credit AIF',
    strategyThesis:
      'Earn 13.5%–14.0% social-impact performing credit yields without a 6-year wait — backed by Northern Arc’s active credit surveillance.',
    returnMetric: 'Target Return',
    asOfDate: '2026-11-30',
    verifiedSource: 'Northern Arc Deck & ZeroInvest Pitch Deck (Slide 15)',
    isActive: true,
  },
  {
    id: 'dezerv-credit-fund-2',
    name: 'Dezerv Credit Fund 2 (Multi-Manager Private Credit FoF)',
    partner: 'Dezerv',
    tier: 2,
    instrumentType: 'PERFORMING_CREDIT',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.14,
    expectedReturnMax: 0.15,
    historicalReturns: {},
    lockinMonths: 72,
    liquidityNote: '6 (+2) year close-ended Cat II AIF with periodic yield distributions.',
    riskLevel: 'MODERATE_CREDIT',
    feeSummary: 'Cat II Fund-of-Funds structure across Mosaic, ICICI & HDFC credit managers',
    taxSummary: 'Cat II AIF pass-through taxation',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Cat II Private Credit Fund-of-Funds',
    strategyThesis:
      'Spreads private credit across India’s top credit managers (Mosaic, ICICI, HDFC) at ~15.0% running gross yield with zero portfolio impairments.',
    returnMetric: 'XIRR / Target IRR',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 15)',
    isActive: true,
  },
  {
    id: 'dezerv-infra-yield-assets-pms',
    name: 'Dezerv Infra Yield Assets PMS',
    partner: 'Dezerv',
    tier: 2,
    instrumentType: 'REAL_ASSETS_INFRA',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.11,
    expectedReturnMax: 0.155,
    historicalReturns: { y1: 7.74, y3: 16.64, si: 15.37 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended PMS holding 100% AAA-rated REITs & InvITs with quarterly payouts.',
    riskLevel: 'NEAR_ZERO',
    feeSummary: 'SEBI PMS net-of-fees reporting',
    taxSummary: 'Tax-efficient REIT/InvIT dividend, interest & capital return split',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'AAA REITs & InvITs Real Asset PMS',
    strategyThesis:
      'Own operational highways, power grids, and Grade-A offices collecting inflation-linked tolls and rents — zero tenant headaches.',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-11-30',
    verifiedSource: 'Dezerv Drive Report & ZeroInvest Pitch Deck (Slide 13)',
    isActive: true,
  },
  {
    id: 'neo-infra-income-opp-ii-aif',
    name: 'Neo Infra Income Opportunities Fund II (via Centricity)',
    partner: 'Neo',
    tier: 2,
    instrumentType: 'REAL_ASSETS_INFRA',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.12,
    expectedReturnMax: 0.18,
    historicalReturns: {},
    lockinMonths: 84,
    liquidityNote: '7-year close-ended Cat II AIF paying 10%–12% p.a. cash distributions.',
    riskLevel: 'NEAR_ZERO',
    feeSummary: 'Institutional Cat II Infra AIF structure',
    taxSummary: 'Cat II AIF pass-through cash yield & exit gains',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Operating Infrastructure Cat II AIF',
    strategyThesis:
      'Acquires cash-flowing operating infrastructure assets delivering 10%–12% annual cash distributions and 18%–20% target IRR (Fund I tracking ~21% gross IRR).',
    returnMetric: 'XIRR / Target IRR',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 13) · Centricity',
    isActive: true,
  },
  {
    id: 'dezerv-shine-commodities-pms',
    name: 'Dezerv SHINE Commodities PMS',
    partner: 'Dezerv',
    tier: 2,
    instrumentType: 'COMMODITIES',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.11,
    expectedReturnMax: 0.15,
    historicalReturns: { y1: 17.94, si: 31.64 },
    lockinMonths: 0,
    liquidityNote: 'Liquid PMS sleeve; institutional precious-metals rebalancing.',
    riskLevel: 'NEAR_ZERO',
    feeSummary: 'SEBI PMS net-of-fees reporting',
    taxSummary: 'Listed ETF/commodity capital gains rules',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Precious Metals & Crisis Hedge PMS',
    strategyThesis:
      'Institutional gold & precious-metals crisis seatbelt built to shine when geopolitical headlines or currency swings rattle equities.',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-11-30',
    verifiedSource: 'Dezerv Drive Report & ZeroInvest Pitch Deck (Slide 13)',
    isActive: true,
  },
  {
    id: 'centricity-gold-silver-etf-basket',
    name: 'Gold & Silver ETF Basket (Kotak / Nippon / ICICI via Centricity)',
    partner: 'Centricity',
    tier: 2,
    instrumentType: 'COMMODITIES',
    currency: 'INR',
    minTicket: 5000,
    expectedReturnMin: 0.1,
    expectedReturnMax: 0.15,
    historicalReturns: { y3: 34.8, y5: 15.3 },
    lockinMonths: 0,
    liquidityNote: 'Daily exchange liquidity starting from ₹500–₹5,000.',
    riskLevel: 'NEAR_ZERO',
    feeSummary: 'Low passive ETF TER (~0.25%–0.50%)',
    taxSummary: '12.5% LTCG on listed Gold/Silver ETFs held >12 months',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Precious Metals ETF Sleeve',
    strategyThesis:
      'A 10%–15% non-correlated portfolio seatbelt accessible at any ticket size with daily exchange liquidity.',
    returnMetric: 'CAGR',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 13) · Centricity',
    isActive: true,
  },
  {
    id: 'abans-multi-asset-usd-fund',
    name: 'Abans Multi Asset Fund (USD · Gold, Silver & Copper Arbitrage)',
    partner: 'Abans',
    tier: 2,
    instrumentType: 'GLOBAL_USD',
    currency: 'USD',
    minTicket: 10000,
    expectedReturnMin: 0.0803,
    expectedReturnMax: 0.11,
    historicalReturns: { y1: 7.41, y3: 7.9, y5: 8.01, si: 8.03 },
    lockinMonths: 0,
    liquidityNote: 'Nil lock-in, monthly exit; open to Resident Indians via RBI LRS (USD 10k via platforms) & NRIs.',
    riskLevel: 'NEAR_ZERO',
    feeSummary: 'Offshore VCC arbitrage class net USD NAV',
    taxSummary: '~11% implied INR return (~9.6% post-tax at 12.5% LTCG)',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Global USD Commodity Arbitrage',
    strategyThesis:
      'Market-neutral global Gold, Silver & Copper arbitrage delivering steady ~8.03% USD CAGR plus natural USD currency protection.',
    returnMetric: 'USD CAGR',
    asOfDate: '2026-11-30',
    verifiedSource: 'Abans Factsheet & ZeroInvest Pitch Deck (Slide 13)',
    isActive: true,
  },
  // Tier 2 Mutual Funds (< ₹1 Lakh entry via Centricity & NJ)
  {
    id: 'mf-icici-balanced-advantage-both',
    name: 'ICICI Prudential Balanced Advantage Fund — Growth (Centricity & NJ)',
    partner: 'ICICI Prudential MF',
    tier: 2,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 5000,
    expectedReturnMin: 0.105,
    expectedReturnMax: 0.135,
    historicalReturns: { y1: 11.42, y3: 13.18, y5: 12.74, si: 11.55 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended dynamic asset allocation MF; 30% free exit within 1Y, nil thereafter.',
    riskLevel: 'NEAR_ZERO',
    feeSummary: 'TER ~0.88%–1.45%',
    taxSummary: '12.5% equity LTCG (>12 months)',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'BOTH',
    amfiSchemeCode: '120377',
    latestNav: 72.18,
    subCategory: 'Balanced Advantage / Dynamic Asset Allocation MF',
    strategyThesis:
      'Automatically trims equities when markets get pricey and adds when cheap — smooth Steady Cruise compounding from ₹5,000.',
    returnMetric: 'CAGR',
    asOfDate: '2026-12-18',
    verifiedSource: 'Partners Data (Centricity & NJ Approved MF List) + AMFI NAV',
    isActive: true,
  },
  {
    id: 'mf-nj-balanced-advantage-fund',
    name: 'NJ Balanced Advantage Fund — Growth (NJ)',
    partner: 'NJ Mutual Fund',
    tier: 2,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 5000,
    expectedReturnMin: 0.095,
    expectedReturnMax: 0.125,
    historicalReturns: { y1: 5.51, y3: 9.75, si: 9.2 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended rule-based dynamic hybrid mutual fund.',
    riskLevel: 'NEAR_ZERO',
    feeSummary: 'Rule-based NJ MF TER',
    taxSummary: 'Equity hybrid LTCG taxation (12.5% >12M)',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'NJ',
    amfiSchemeCode: '149247',
    latestNav: 14.29,
    subCategory: 'Rule-Based Balanced Advantage MF',
    strategyThesis:
      '100% emotion-free, factor-driven dynamic balance between equity, arbitrage, and fixed income.',
    returnMetric: 'CAGR',
    asOfDate: '2026-11-30',
    verifiedSource: 'NJ Drive Report & ZeroInvest Pitch Deck (Slide 23)',
    isActive: true,
  },
  {
    id: 'mf-icici-multi-asset-fund-centricity',
    name: 'ICICI Prudential Multi-Asset Fund — Growth (Centricity & NJ)',
    partner: 'ICICI Prudential MF',
    tier: 2,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 5000,
    expectedReturnMin: 0.115,
    expectedReturnMax: 0.15,
    historicalReturns: { y1: 13.85, y3: 18.42, y5: 19.1, si: 20.6 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended equity + debt + gold/commodities + REITs MF.',
    riskLevel: 'NEAR_ZERO',
    feeSummary: 'TER ~0.72%–1.48%',
    taxSummary: 'Equity-oriented taxation (12.5% LTCG >12M)',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'BOTH',
    amfiSchemeCode: '120334',
    latestNav: 745.64,
    subCategory: 'Multi-Asset Allocation Mutual Fund',
    strategyThesis:
      'Blends Indian equities, fixed income, gold/silver, and real-asset units inside one tax-smart mutual fund ticket.',
    returnMetric: 'CAGR',
    asOfDate: '2026-12-18',
    verifiedSource: 'Partners Data (Centricity & NJ Approved MF List) + AMFI NAV',
    isActive: true,
  },

  // =========================================================================
  // TIER 3 — GROWTH TURBO (High Risk · Surplus Wealth Creation · 20%+)
  // =========================================================================
  {
    id: 'abans-mld-series-171-hdfc-bank',
    name: 'Abans 1.6x HDFC Bank Accelerated MLD (Series 171 · Non-PP)',
    partner: 'Abans',
    tier: 3,
    instrumentType: 'SINGLE_STOCK_MLD',
    currency: 'INR',
    minTicket: 100000,
    expectedReturnMin: 0.2,
    expectedReturnMax: 0.3004,
    historicalReturns: {},
    lockinMonths: 31,
    liquidityNote: '935 days (~2.5 years) tenure; 160% upside participation up to +96% abs; 1:1 downside (Non-PP).',
    riskLevel: 'HIGH',
    feeSummary: 'Zero annual management fee; structured payoff',
    taxSummary: 'Taxed at maturity redemption',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Single-Stock Accelerated Upside MLD (Non-PP)',
    strategyThesis:
      '1.6x HDFC Bank upside up to +96% absolute (30.04% CAGR) from ₹1 Lakh — strictly for high-conviction surplus willing to take 1:1 stock downside.',
    returnMetric: 'Payoff CAGR',
    asOfDate: '2026-10-08',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 17)',
    isActive: true,
  },
  {
    id: 'motilal-oswal-founders-pms',
    name: 'Motilal Oswal Founders Portfolio PMS',
    partner: 'Motilal Oswal',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.18,
    expectedReturnMax: 0.25,
    historicalReturns: { y1: 10.65, y3: 15.44, si: 24.48 },
    lockinMonths: 0,
    liquidityNote: 'No lock-in; direct demat stock ownership.',
    riskLevel: 'HIGH',
    feeSummary: 'SEBI PMS QGLP fee structure (net TWRR)',
    taxSummary: 'Direct demat investor-level equity capital gains',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Founder-Led Multi-Cap Equity PMS',
    strategyThesis:
      'Backs high-growth founder-led Indian businesses (≥26% promoter stake, ₹1,008+ Cr skin in the game); 24.48% SI CAGR (+8.33% SI alpha vs BSE 500 TRI).',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slides 18–19)',
    isActive: true,
  },
  {
    id: 'motilal-oswal-mid-to-mega-pms',
    name: 'Motilal Oswal Mid to Mega Strategy PMS',
    partner: 'Motilal Oswal',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.18,
    expectedReturnMax: 0.24,
    historicalReturns: { y1: 6.4, y3: 17.2, si: 21.4 },
    lockinMonths: 0,
    liquidityNote: 'No lock-in; direct demat ownership (>96% active share).',
    riskLevel: 'HIGH',
    feeSummary: 'SEBI PMS net TWRR',
    taxSummary: 'Direct demat equity LTCG/STCG',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Mid-Cap Growth Equity PMS',
    strategyThesis:
      'Spots tomorrow’s mega-cap leaders while they are still mid/small caps (+13.5% 1Y alpha & +7.2% 3Y alpha vs BSE 500 TRI).',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-10-31',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 19)',
    isActive: true,
  },
  {
    id: 'motilal-oswal-india-growth-pms',
    name: 'Motilal Oswal India Growth Strategy PMS',
    partner: 'Motilal Oswal',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.17,
    expectedReturnMax: 0.23,
    historicalReturns: { y1: 13.06, si: 17.78 },
    lockinMonths: 0,
    liquidityNote: 'No lock-in; direct demat stock ownership.',
    riskLevel: 'HIGH',
    feeSummary: 'SEBI PMS net TWRR',
    taxSummary: 'Direct demat equity LTCG/STCG',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Multi-Cap Growth Equity PMS',
    strategyThesis:
      'Targets category winners across EMS, manufacturing, financials & consumption (+20.20% 1Y alpha vs BSE 500 TRI).',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-10-31',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 19)',
    isActive: true,
  },
  {
    id: 'motilal-oswal-value-migration-pms',
    name: 'Motilal Oswal Value Migration Strategy PMS',
    partner: 'Motilal Oswal',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.16,
    expectedReturnMax: 0.21,
    historicalReturns: { y3: 14.5, si: 19.2 },
    lockinMonths: 0,
    liquidityNote: 'No lock-in; 23-year flagship track record (~55.8x NAV growth since Feb 2003).',
    riskLevel: 'HIGH',
    feeSummary: 'SEBI PMS net TWRR',
    taxSummary: 'Direct demat equity LTCG/STCG',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 4800,
    subCategory: '23-Year Legacy Equity PMS',
    strategyThesis:
      'Follows shifting industry profit pools across 23+ years (~55.8x NAV growth across ₹4,800 Cr AUM).',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-10-31',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 19)',
    isActive: true,
  },
  {
    id: 'motilal-oswal-founders-aif',
    name: 'Motilal Oswal Founders Cat III AIF (Series I & VII)',
    partner: 'Motilal Oswal',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.18,
    expectedReturnMax: 0.24,
    historicalReturns: { y1: 13.23, y3: 16.95, si: 23.84 },
    lockinMonths: 12,
    liquidityNote: 'Open/periodic Cat III AIF liquidity; fund discharges taxes cleanly.',
    riskLevel: 'HIGH',
    feeSummary: 'Cat III AIF institutional share class',
    taxSummary: 'Fund-level tax discharge keeps your personal ITR clean',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 16376,
    subCategory: 'Category III Equity AIF',
    strategyThesis:
      'Focused 25–30 high-growth founder-led businesses inside a ₹16,376+ Cr Category III AIF wrapper.',
    returnMetric: 'TWRR / CAGR',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 20)',
    isActive: true,
  },
  {
    id: 'motilal-oswal-india-excellence-mid-to-mega-aif',
    name: 'Motilal Oswal Mid to Mega / India Excellence Cat III AIF (S-IV)',
    partner: 'Motilal Oswal',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.18,
    expectedReturnMax: 0.24,
    historicalReturns: { y1: 18.08, y3: 17.89 },
    lockinMonths: 12,
    liquidityNote: '25% initial staggered drawdown; monthly exits post-100% drawdown (1% exit load <1Y).',
    riskLevel: 'HIGH',
    feeSummary: 'Cat III AIF share class',
    taxSummary: 'Fund-level tax discharge',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Staggered-Drawdown Mid-Cap Cat III AIF',
    strategyThesis:
      'Step into mid-cap alpha gradually with a 25% upfront drawdown to remove lump-sum market-timing jitters.',
    returnMetric: 'TWRR / CAGR',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 20)',
    isActive: true,
  },
  {
    id: 'motilal-oswal-gift-city-founders-usd',
    name: 'Motilal Oswal GIFT City IFSC Founders Trust (USD)',
    partner: 'Motilal Oswal',
    tier: 3,
    instrumentType: 'GLOBAL_USD',
    currency: 'USD',
    minTicket: 150000,
    expectedReturnMin: 0.14,
    expectedReturnMax: 0.2,
    historicalReturns: { y1: 9.5, si: 5.2 },
    lockinMonths: 12,
    liquidityNote: 'USD-in / USD-out GIFT City IFSC (~3Y horizon; USD 50k min for US Accredited Investors).',
    riskLevel: 'HIGH',
    feeSummary: 'IFSCA regulated USD AIF class',
    taxSummary: 'No Indian PAN/bank needed; US CPA-friendly Non-PFIC Schedule K-1',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 157,
    subCategory: 'GIFT City IFSC USD Equity AIF',
    strategyThesis:
      'Zero-friction USD doorway for global NRIs into Motilal Oswal’s flagship Founders equity strategy.',
    returnMetric: 'USD CAGR',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 21)',
    isActive: true,
  },
  {
    id: 'motilal-oswal-gift-city-india-equity-fof-usd',
    name: 'Motilal Oswal GIFT City India Equity FoF (Large & Mid Cap · USD)',
    partner: 'Motilal Oswal',
    tier: 3,
    instrumentType: 'GLOBAL_USD',
    currency: 'USD',
    minTicket: 150000,
    expectedReturnMin: 0.13,
    expectedReturnMax: 0.19,
    historicalReturns: { y1: 4.4, si: 7.4 },
    lockinMonths: 12,
    liquidityNote: 'USD-in / USD-out GIFT City IFSC (~3Y recommended horizon).',
    riskLevel: 'HIGH',
    feeSummary: 'IFSCA USD Fund-of-Funds structure',
    taxSummary: 'Zero NRE/NRO juggling; IFSCA tax framework',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 88,
    subCategory: 'GIFT City IFSC USD Fund-of-Funds',
    strategyThesis:
      'One-ticket USD Fund-of-Funds capturing India’s large & mid-cap leaders (+5.6% 1Y outperformance over MSCI India).',
    returnMetric: 'USD CAGR',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 21)',
    isActive: true,
  },
  {
    id: 'alchemy-select-stock-pms',
    name: 'Alchemy Select Stock PMS (via NJ)',
    partner: 'Alchemy Capital',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.16,
    expectedReturnMax: 0.22,
    historicalReturns: { y1: 4.09, y3: 18.45, y5: 12.87, si: 14.14 },
    lockinMonths: 0,
    liquidityNote: 'No lock-in; direct equity PMS.',
    riskLevel: 'HIGH',
    feeSummary: 'SEBI PMS TWRR net of fees',
    taxSummary: 'Investor-level equity capital gains',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 5277.9,
    subCategory: 'Multi-Cap High-Conviction Equity PMS',
    strategyThesis:
      '20+ year pedigree across ₹5,278 Cr AUM — delivered +13.5% 1Y bear-market alpha over Nifty 50 TRI (3Y rolling median 21.22%).',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-10-31',
    verifiedSource: 'NJ Wealth PMS & AIF Performance Watch & Pitch Deck (Slide 22)',
    isActive: true,
  },
  {
    id: 'alchemy-emerging-leaders-s2-aif',
    name: 'Alchemy Emerging Leaders of Tomorrow Series 2 (Cat III AIF via NJ)',
    partner: 'Alchemy Capital',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.18,
    expectedReturnMax: 0.24,
    historicalReturns: { y1: 16.72, y3: 20.08 },
    lockinMonths: 36,
    liquidityNote: 'Category III Equity AIF (~3Y horizon).',
    riskLevel: 'HIGH',
    feeSummary: 'Cat III AIF structure',
    taxSummary: 'Fund-level Cat III tax discharge',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 344.4,
    subCategory: 'Emerging Leaders Cat III Equity AIF',
    strategyThesis:
      'Delivered +16.72% 1Y when Nifty 50 TRI fell −9.45% (+26.2% bear-market alpha) and +20.08% 3Y CAGR.',
    returnMetric: 'TWRR / CAGR',
    asOfDate: '2026-10-31',
    verifiedSource: 'NJ Wealth PMS & AIF Performance Watch & Pitch Deck (Slide 22)',
    isActive: true,
  },
  {
    id: 'alchemy-leaders-of-tomorrow-aif',
    name: 'Alchemy Leaders of Tomorrow (Cat III AIF via NJ)',
    partner: 'Alchemy Capital',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.16,
    expectedReturnMax: 0.22,
    historicalReturns: { y1: 9.13, y3: 15.92, y5: 13.6 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended Cat III Equity AIF.',
    riskLevel: 'HIGH',
    feeSummary: 'Cat III AIF structure',
    taxSummary: 'Fund-level Cat III tax discharge',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 958.2,
    subCategory: 'Open-Ended Cat III Equity AIF',
    strategyThesis:
      '3Y rolling median return of 20.38% (5Y rolling 17.70%) capturing structural mid-to-large growth leaders.',
    returnMetric: 'TWRR / CAGR',
    asOfDate: '2026-10-31',
    verifiedSource: 'NJ Wealth PMS & AIF Performance Watch & Pitch Deck (Slide 22)',
    isActive: true,
  },
  {
    id: 'aionios-alpha-fund-i',
    name: 'Aionios Alpha Fund I (Cat III AIF)',
    partner: 'Aionios',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.18,
    expectedReturnMax: 0.24,
    historicalReturns: { y1: 5.8, y3: 7.3, si: 19.1 },
    lockinMonths: 12,
    liquidityNote: 'Concentrated 20–25 stock all-cap Cat III AIF (~1/3 of ₹300 Cr AUM is manager’s own capital).',
    riskLevel: 'HIGH',
    feeSummary: 'Cat III AIF; team reinvests ≥50% of carry in perpetuity',
    taxSummary: 'Cat III AIF fund-level tax discharge (19.1% Gross SI / 16.3% Net SI)',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 300,
    subCategory: 'Concentrated All-Cap Cat III AIF',
    strategyThesis:
      'Looks where nobody else looks — near-zero index overlap led by Kuleen Tanna with ~1/3 manager skin in the game (+19.1% Gross SI vs 15.2% NSE 500).',
    returnMetric: 'Gross TWRR',
    asOfDate: '2026-11-30',
    verifiedSource: 'Aionios Alpha Factsheet (Nov 2026) & Pitch Deck (Slide 25)',
    isActive: true,
  },
  {
    id: 'itus-all-weather-pms',
    name: 'ITUS Capital All-Weather Fundamental Value PMS',
    partner: 'ITUS Capital',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.16,
    expectedReturnMax: 0.22,
    historicalReturns: { y1: 10.75, y3: 10.19, y5: 9.91, si: 17.16 },
    lockinMonths: 0,
    liquidityNote: 'Daily liquidity, nil exit load; open to Domestic & NRI (PIS / Non-PIS) investors.',
    riskLevel: 'HIGH',
    feeSummary: '2% fixed PMS fee · Nil exit load',
    taxSummary: 'Direct equity demat ownership · Investor-level tax',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Low-Beta All-Weather Multi-Cap PMS',
    strategyThesis:
      'Cycle-aware 25–35 stock compounding (0.79 portfolio beta, never had a negative 3Y rolling period — worst 3Y ever +6.03%, SI +17.16%).',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-11-30',
    verifiedSource: 'ITUS Factsheet & ZeroInvest Pitch Deck (Slide 24)',
    isActive: true,
  },
  {
    id: 'itus-all-weather-equity-aif',
    name: 'ITUS Capital All-Weather Equity Opportunities Cat III AIF',
    partner: 'ITUS Capital',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 10000000,
    expectedReturnMin: 0.16,
    expectedReturnMax: 0.22,
    historicalReturns: {},
    lockinMonths: 0,
    liquidityNote: 'Fortnightly liquidity, nil exit load; fund-level tax discharge.',
    riskLevel: 'HIGH',
    feeSummary: 'Cat III AIF class · Nil exit load',
    taxSummary: 'Fund-level tax (Kotak custodian, EY tax advisor)',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'Open-Ended All-Weather Cat III AIF',
    strategyThesis:
      'Held 2026 drawdown to just −2.00% post-tax vs −12.27% Nifty 50 TRI (+10.27% downside cushion).',
    returnMetric: 'Post-Tax TWRR',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 24)',
    isActive: true,
  },
  {
    id: 'itus-offshore-fpi-usd',
    name: 'ITUS Capital Offshore FPI India Equity Route (USD · NRI)',
    partner: 'ITUS Capital',
    tier: 3,
    instrumentType: 'GLOBAL_USD',
    currency: 'USD',
    minTicket: 150000,
    expectedReturnMin: 0.14,
    expectedReturnMax: 0.2,
    historicalReturns: { y1: 10.75, si: 17.16 },
    lockinMonths: 0,
    liquidityNote: 'Monthly liquidity in USD, nil exit load.',
    riskLevel: 'HIGH',
    feeSummary: 'Institutional FPI class · Nil exit load',
    taxSummary: 'Treaty-based USD tax structure (Apex, DBS, KPMG)',
    isMldPreferred: false,
    isSocialImpact: false,
    subCategory: 'NRI & Global Offshore USD FPI',
    strategyThesis:
      'Lets NRIs and global families plug directly into the identical ITUS All-Weather India equity book in USD.',
    returnMetric: 'USD CAGR',
    asOfDate: '2026-11-30',
    verifiedSource: 'ZeroInvest Offerings Pitch Deck (Slide 24)',
    isActive: true,
  },
  {
    id: 'nj-multicap-rule-based-pms',
    name: 'NJ Multicap Rule-Based Equity PMS',
    partner: 'NJ Asset Management',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.15,
    expectedReturnMax: 0.21,
    historicalReturns: { y1: 11.0, y3: 15.0, y5: 15.19, si: 14.64 },
    lockinMonths: 0,
    liquidityNote: 'Nil exit load; ₹25L strategy sleeve inside ₹50L NJ PMS account.',
    riskLevel: 'HIGH',
    feeSummary: 'SEBI PMS TWRR net of fees · Nil exit load',
    taxSummary: 'Direct demat equity taxation',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 723,
    subCategory: '100% Rule-Based Factor Equity PMS',
    strategyThesis:
      'Rules over gut feel — systematic Quality, Value & Momentum factor portfolio with 0% negative 5-year rolling periods.',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-11-30',
    verifiedSource: 'NJ PMS Deck & ZeroInvest Pitch Deck (Slide 23)',
    isActive: true,
  },
  {
    id: 'nj-bluechip-rule-based-pms',
    name: 'NJ Bluechip Rule-Based Equity PMS',
    partner: 'NJ Asset Management',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.13,
    expectedReturnMax: 0.18,
    historicalReturns: { y1: -3.9, y3: 6.91, si: 11.43 },
    lockinMonths: 0,
    liquidityNote: 'Nil exit load; large-cap factor discipline.',
    riskLevel: 'HIGH',
    feeSummary: 'SEBI PMS TWRR net of fees · Nil exit load',
    taxSummary: 'Direct demat equity taxation',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 1526,
    subCategory: 'Large-Cap Factor Equity PMS',
    strategyThesis:
      '₹1,526 Cr rule-based large-cap portfolio delivering equity compounding with noticeably gentler drawdowns.',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-11-30',
    verifiedSource: 'NJ PMS Deck & ZeroInvest Pitch Deck (Slide 23)',
    isActive: true,
  },
  {
    id: 'ask-iep-pms-nj',
    name: 'ASK Indian Entrepreneur Portfolio (IEP) PMS (via NJ)',
    partner: 'ASK Investment Managers',
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    currency: 'INR',
    minTicket: 5000000,
    expectedReturnMin: 0.14,
    expectedReturnMax: 0.2,
    historicalReturns: { y1: -15.28, y3: 1.89, si: 9.01 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended direct equity PMS across ₹4,696 Cr AUM.',
    riskLevel: 'HIGH',
    feeSummary: 'SEBI PMS net TWRR',
    taxSummary: 'Direct demat equity taxation',
    isMldPreferred: false,
    isSocialImpact: false,
    aumCr: 4696,
    subCategory: 'Entrepreneur-Focused Equity PMS',
    strategyThesis:
      'Large ₹4,696 Cr institutional entrepreneur-focused PMS currently navigating a cyclical growth-quality lag.',
    returnMetric: 'TWRR (CAGR)',
    asOfDate: '2026-10-31',
    verifiedSource: 'NJ Wealth Watch & ZeroInvest Pitch Deck (Slide 18)',
    isActive: true,
  },
  // Tier 3 Mutual Funds (< ₹1 Lakh entry via Centricity & NJ)
  {
    id: 'mf-parag-parikh-flexi-cap-both',
    name: 'Parag Parikh Flexi Cap Fund — Growth (Centricity & NJ)',
    partner: 'PPFAS Mutual Fund',
    tier: 3,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 1000,
    expectedReturnMin: 0.16,
    expectedReturnMax: 0.22,
    historicalReturns: { y1: 14.8, y3: 19.6, y5: 18.9, si: 19.4 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended equity MF; 10% units exit-load free within 1Y.',
    riskLevel: 'HIGH',
    feeSummary: 'TER ~0.63%–1.33%',
    taxSummary: '12.5% equity LTCG (>12 months, ₹1.25L annual exemption)',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'BOTH',
    amfiSchemeCode: '122639',
    latestNav: 86.42,
    subCategory: 'Flexi-Cap Equity Mutual Fund',
    strategyThesis:
      'Value-disciplined, skin-in-the-game flexi-cap compounder — lets any saver start Growth Turbo from ₹1,000.',
    returnMetric: 'CAGR',
    asOfDate: '2026-12-18',
    verifiedSource: 'Partners Data (Centricity & NJ Approved MF List) + AMFI NAV',
    isActive: true,
  },
  {
    id: 'mf-hdfc-mid-cap-opportunities-both',
    name: 'HDFC Mid-Cap Opportunities Fund — Growth (Centricity & NJ)',
    partner: 'HDFC Mutual Fund',
    tier: 3,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 5000,
    expectedReturnMin: 0.18,
    expectedReturnMax: 0.24,
    historicalReturns: { y1: 16.2, y3: 23.4, y5: 22.1, si: 21.3 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended mid-cap equity MF (1% exit load <1Y).',
    riskLevel: 'HIGH',
    feeSummary: 'TER ~0.76%–1.42%',
    taxSummary: '12.5% equity LTCG (>12 months)',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'BOTH',
    amfiSchemeCode: '118989',
    latestNav: 194.18,
    subCategory: 'Mid-Cap Equity Mutual Fund',
    strategyThesis:
      'Long-tenured mid-cap quality compounder ideal for 5–10+ year surplus goals and conscious Tier 3 acceleration.',
    returnMetric: 'CAGR',
    asOfDate: '2026-12-18',
    verifiedSource: 'Partners Data (Centricity & NJ Approved MF List) + AMFI NAV',
    isActive: true,
  },
  {
    id: 'mf-bandhan-small-cap-centricity-nj',
    name: 'Bandhan Small Cap Fund — Growth (Centricity & NJ)',
    partner: 'Bandhan Mutual Fund',
    tier: 3,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 1000,
    expectedReturnMin: 0.2,
    expectedReturnMax: 0.28,
    historicalReturns: { y1: 19.4, y3: 27.8, y5: 25.6, si: 29.0 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended small-cap MF without lump-sum pause restrictions.',
    riskLevel: 'HIGH',
    feeSummary: 'TER ~0.41%–1.68%',
    taxSummary: '12.5% equity LTCG (>12 months)',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'BOTH',
    amfiSchemeCode: '147946',
    latestNav: 48.75,
    subCategory: 'Small-Cap Equity Mutual Fund',
    strategyThesis:
      'High-conviction diversified small-cap surplus builder with verified 29.0% SI CAGR and open liquidity.',
    returnMetric: 'CAGR',
    asOfDate: '2026-12-18',
    verifiedSource: 'Partners Data (Centricity & NJ Approved MF List) + AMFI NAV',
    isActive: true,
  },
  {
    id: 'mf-nj-flexi-cap-fund',
    name: 'NJ Flexi Cap Fund — Growth (NJ)',
    partner: 'NJ Mutual Fund',
    tier: 3,
    instrumentType: 'MUTUAL_FUND',
    currency: 'INR',
    minTicket: 5000,
    expectedReturnMin: 0.15,
    expectedReturnMax: 0.21,
    historicalReturns: { y1: 9.8, y3: 16.4, si: 15.9 },
    lockinMonths: 0,
    liquidityNote: 'Open-ended 100% rule-based factor equity MF.',
    riskLevel: 'HIGH',
    feeSummary: 'Rule-based NJ MF TER',
    taxSummary: '12.5% equity LTCG (>12 months)',
    isMldPreferred: false,
    isSocialImpact: false,
    mfDistributionChannel: 'NJ',
    amfiSchemeCode: '151912',
    latestNav: 13.84,
    subCategory: 'Factor Flexi-Cap Mutual Fund',
    strategyThesis:
      'Brings NJ’s 100% rule-based Quality & Momentum factor engine to savers starting at ₹5,000.',
    returnMetric: 'CAGR',
    asOfDate: '2026-12-18',
    verifiedSource: 'Partners Data (NJ MF List) + AMFI NAV',
    isActive: true,
  },
];

export const SEED_REPRESENTATIVES: Representative[] = [
  {
    id: 'rep-divyam-shah',
    name: 'Divyam Malay Shah',
    email: 'divyam096@gmail.com',
    roleTitle: 'Partner & Advisor',
    calIdUrl: 'https://cal.id/divyam/discovery-call',
    isDefault: true,
    isActive: true,
  },
  {
    id: 'rep-malay-shah',
    name: 'Malay K Shah',
    email: 'malay.k.shah@gmail.com',
    roleTitle: 'Partner & Advisor',
    calIdUrl: 'https://cal.id/divyam/discovery-call',
    isDefault: false,
    isActive: true,
  },
];

export const SEED_PLATFORM_SETTINGS: PlatformSettings = {
  defaultInflationRate: 0.06,
  socialImpactPriorityEnabled: true,
  socialImpactTieBreakerPct: 0.005,
  defaultCalIdUrl: 'https://cal.id/divyam/discovery-call',
  adminEmails: ['divyam096@gmail.com'],
  updatedAt: '2026-12-27T00:00:00.000Z',
};

export const EXAMPLE_USER_PROFILE: UserFinanceProfile = {
  investableCapitalInr: 2500000, // ₹25 Lakh
  existingSafeReservesInr: 600000, // ₹6 Lakh
  basicNeedsSecured: true,
  monthlyInvestableInr: 50000,
  riskComfort: 'BALANCED',
  isNri: false,
  isAccredited: false,
  allowTier3Acceleration: true,
  tier3AccelerationCapPct: 0.35,
};

export const EXAMPLE_LIFE_GOALS: LifeGoal[] = [
  {
    id: 'goal-daughter-college',
    title: "Daughter's Higher Education",
    category: 'EDUCATION',
    bucket: 'BUCKET_A_MILESTONE',
    costTodayInr: 1800000,
    targetYear: 2034,
  },
  {
    id: 'goal-family-sabbatical',
    title: 'European Family Travel',
    category: 'TRAVEL',
    bucket: 'BUCKET_B_LIFESTYLE',
    costTodayInr: 500000,
    targetYear: 2030,
  },
  {
    id: 'goal-freedom-corpus',
    title: 'Long-Term Passive Freedom Corpus',
    category: 'FI',
    bucket: 'BUCKET_C_WEALTH',
    costTodayInr: 7500000,
    targetYear: 2038,
  },
];

// ============================================================================
// REACTIVE SUBSCRIPTION & GUEST LOCALSTORAGE HELPERS
// ============================================================================
type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeMockState(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyMockState(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function readGuestPreferences(): UserPreferences {
  if (typeof window === 'undefined') {
    return { preferredOfferingIds: [], preferredInstrumentTypes: [], preferredPartners: [] };
  }
  try {
    const raw = window.localStorage.getItem(GUEST_PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return { preferredOfferingIds: [], preferredInstrumentTypes: [], preferredPartners: [] };
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      preferredOfferingIds: Array.isArray(parsed.preferredOfferingIds)
        ? parsed.preferredOfferingIds
        : [],
      preferredInstrumentTypes: Array.isArray(parsed.preferredInstrumentTypes)
        ? parsed.preferredInstrumentTypes
        : [],
      preferredPartners: Array.isArray(parsed.preferredPartners) ? parsed.preferredPartners : [],
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return { preferredOfferingIds: [], preferredInstrumentTypes: [], preferredPartners: [] };
  }
}

export function writeGuestPreferences(preferences: UserPreferences): UserPreferences {
  const next: UserPreferences = {
    preferredOfferingIds: Array.from(new Set(preferences.preferredOfferingIds)),
    preferredInstrumentTypes: Array.from(new Set(preferences.preferredInstrumentTypes)),
    preferredPartners: Array.from(new Set(preferences.preferredPartners)),
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(GUEST_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
  }
  notifyMockState();
  return next;
}

export function clearGuestPreferences(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(GUEST_PREFERENCES_STORAGE_KEY);
  }
  notifyMockState();
}

export function getGuestPreferencesCount(): number {
  const prefs = readGuestPreferences();
  return (
    prefs.preferredOfferingIds.length +
    prefs.preferredInstrumentTypes.length +
    prefs.preferredPartners.length
  );
}

export function mergeUserPreferences(a: UserPreferences, b: UserPreferences): UserPreferences {
  return {
    preferredOfferingIds: Array.from(
      new Set([...a.preferredOfferingIds, ...b.preferredOfferingIds])
    ),
    preferredInstrumentTypes: Array.from(
      new Set([...a.preferredInstrumentTypes, ...b.preferredInstrumentTypes])
    ),
    preferredPartners: Array.from(new Set([...a.preferredPartners, ...b.preferredPartners])),
    updatedAt: new Date().toISOString(),
  };
}

export function filterOfferingsCatalog(
  catalog: Offering[],
  query?: OfferingsQuery
): Offering[] {
  let list = catalog.filter((o) => o.isActive);
  if (!query) return list;

  if (query.tier !== undefined) {
    list = list.filter((o) => o.tier === query.tier);
  }
  if (query.risk !== undefined) {
    list = list.filter((o) => o.riskLevel === query.risk);
  }
  if (query.maxMinTicket !== undefined) {
    list = list.filter((o) => o.minTicket <= query.maxMinTicket!);
  }
  if (query.minTicketFloor !== undefined) {
    list = list.filter((o) => o.minTicket >= query.minTicketFloor!);
  }
  if (query.maxLockinMonths !== undefined) {
    list = list.filter((o) => o.lockinMonths <= query.maxLockinMonths!);
  }
  if (query.instrumentType !== undefined) {
    list = list.filter((o) => o.instrumentType === query.instrumentType);
  }
  if (query.partner !== undefined && query.partner.trim() !== '') {
    const p = query.partner.toLowerCase();
    list = list.filter((o) => o.partner.toLowerCase() === p);
  }
  if (query.socialImpactOnly) {
    list = list.filter((o) => o.isSocialImpact);
  }
  if (query.currency) {
    list = list.filter((o) => o.currency === query.currency);
  }
  if (query.q && query.q.trim() !== '') {
    const q = query.q.trim().toLowerCase();
    list = list.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.partner.toLowerCase().includes(q) ||
        (o.subCategory ?? '').toLowerCase().includes(q) ||
        (o.strategyThesis ?? '').toLowerCase().includes(q)
    );
  }

  return list;
}

// ============================================================================
// LIGHTWEIGHT MOCK PLAN COMPUTATION (for Wave 1 UI Isolation Tests)
// ============================================================================
function buildMockPlan(
  userId: string,
  req: ComputePlanRequest,
  catalog: Offering[],
  settings: PlatformSettings
): ZeroInvestPlan {
  const { profile, goals, preferences } = req;
  const inflation = settings.defaultInflationRate;
  const currentYear = 2026;
  const capital = Math.max(0, profile.investableCapitalInr);
  const basicNeedsReserveInr = profile.basicNeedsSecured
    ? 0
    : Math.min(capital, Math.max(300000, Math.round(capital * 0.35)));

  const remaining = Math.max(0, capital - basicNeedsReserveInr);
  const t1Share = profile.riskComfort === 'CONSERVATIVE' ? 0.55 : profile.riskComfort === 'BALANCED' ? 0.35 : 0.25;
  const t3Share =
    profile.allowTier3Acceleration || profile.basicNeedsSecured
      ? profile.riskComfort === 'CONSERVATIVE'
        ? 0.1
        : profile.riskComfort === 'BALANCED'
        ? 0.25
        : 0.4
      : 0;
  const t2Share = Math.max(0, 1 - t1Share - t3Share);

  const tierAmounts: Record<TierId, number> = {
    1: Math.round(basicNeedsReserveInr + remaining * t1Share),
    2: Math.round(remaining * t2Share),
    3: Math.max(0, capital - Math.round(basicNeedsReserveInr + remaining * t1Share) - Math.round(remaining * t2Share)),
  };

  const pickForTier = (tier: TierId, amount: number): TierAllocation => {
    const meta = TIER_META[tier];
    if (amount <= 0) {
      return {
        tier,
        label: meta.name,
        allocatedInr: 0,
        expectedReturnMin: meta.targetMin,
        expectedReturnMax: meta.targetMax,
        instruments: [],
      };
    }

    const eligible = catalog
      .filter((o) => o.isActive && o.tier === tier && o.currency === 'INR' && o.minTicket <= amount)
      .sort((a, b) => {
        const aPref = preferences?.preferredOfferingIds.includes(a.id) ? 1 : 0;
        const bPref = preferences?.preferredOfferingIds.includes(b.id) ? 1 : 0;
        if (aPref !== bPref) return bPref - aPref;
        if (a.isMldPreferred !== b.isMldPreferred) return a.isMldPreferred ? -1 : 1;
        if (settings.socialImpactPriorityEnabled && a.isSocialImpact !== b.isSocialImpact) {
          return a.isSocialImpact ? -1 : 1;
        }
        return b.expectedReturnMin - a.expectedReturnMin;
      });

    const chosen = eligible.slice(0, Math.min(2, eligible.length));
    const perItem = chosen.length > 0 ? Math.round(amount / chosen.length) : 0;

    return {
      tier,
      label: meta.name,
      allocatedInr: amount,
      expectedReturnMin: meta.targetMin,
      expectedReturnMax: meta.targetMax,
      instruments: chosen.map((item, idx) => {
        const isPref = Boolean(
          preferences?.preferredOfferingIds.includes(item.id) ||
            preferences?.preferredPartners.includes(item.partner) ||
            preferences?.preferredInstrumentTypes.includes(item.instrumentType)
        );
        const badges: TierAllocation['instruments'][number]['badges'] = [];
        if (tier === 1 && idx === 0 && basicNeedsReserveInr > 0) badges.push('BASIC_NEEDS_RESERVE');
        if (item.isMldPreferred) badges.push('PREFERRED_MLD');
        if (item.isSocialImpact) badges.push('SOCIAL_IMPACT_PRIORITY');
        if (isPref) badges.push('USER_PREFERENCE');

        return {
          offeringId: item.id,
          allocatedInr: idx === chosen.length - 1 ? amount - perItem * (chosen.length - 1) : perItem,
          selectionMode: isPref ? 'USER_PREFERENCE' : req.useAi ? 'AI_OPENROUTER' : 'RULE_BASED',
          rationale:
            item.strategyThesis ??
            `Selected for ${meta.shortTitle} to work passively like an upgraded FD while respecting your ticket size and timeline.`,
          badges,
        };
      }),
    };
  };

  const tiers: TierAllocation[] = [
    pickForTier(1, tierAmounts[1]),
    pickForTier(2, tierAmounts[2]),
    pickForTier(3, tierAmounts[3]),
  ];

  const goalBreakdowns = goals.map((g) => {
    const yearsLeft = Math.max(1, g.targetYear - currentYear);
    const futureNeedInr = Math.round(g.costTodayInr * Math.pow(1 + inflation, yearsLeft));
    const shareCapital = Math.max(1, capital / Math.max(1, goals.length));
    const requiredReturn = Math.pow(futureNeedInr / shareCapital, 1 / yearsLeft) - 1;
    const assignedTier: TierId =
      g.bucket === 'BASIC_NEEDS'
        ? 1
        : g.bucket === 'BUCKET_C_WEALTH'
        ? 3
        : requiredReturn <= 0.08
        ? 1
        : requiredReturn <= 0.12
        ? 2
        : profile.allowTier3Acceleration && yearsLeft >= 5
        ? 3
        : 2;
    return {
      goalId: g.id,
      title: g.title,
      bucket: g.bucket,
      costTodayInr: g.costTodayInr,
      futureNeedInr,
      yearsLeft,
      requiredReturn,
      assignedTier,
      usedTier3Acceleration: assignedTier === 3 && g.bucket === 'BUCKET_A_MILESTONE',
      note:
        assignedTier === 1
          ? 'Guarded inside The Vault for fixed-date certainty.'
          : assignedTier === 2
          ? 'Paced smoothly in Steady Cruise to outrun 6% inflation.'
          : 'Compounding surplus in Growth Turbo with seed-recovery checkpoints.',
    };
  });

  const t3Alloc = tierAmounts[3];
  const crashLoss = Math.round(t3Alloc * 0.3);

  return {
    id: 'plan-mock-active',
    userId,
    profile,
    goals,
    inflationRate: inflation,
    basicNeedsReserveInr,
    tiers,
    goalBreakdowns,
    tier3StressPreview:
      t3Alloc > 0
        ? {
            drawdownPct: -0.3,
            tier3AllocatedInr: t3Alloc,
            year1CrashLossInr: crashLoss,
            portfolioValueAfterCrashInr: Math.max(0, capital - crashLoss),
            protectedFoundationInr: tierAmounts[1] + tierAmounts[2],
            summary: `Even in a −30% Year-1 stock storm, your Tier 1 & Tier 2 foundation stays untouched while only surplus weathers the dip.`,
          }
        : undefined,
    roadmapEvents: [
      {
        year: currentYear + 1,
        type: 'REVIEW' as const,
        title: 'Annual Passive Health Check & Inflation Floor Audit',
        summary: 'Confirm Tier 1 Vault yields outpace inflation with minimal intervention needed.',
        estimatedValueInr: Math.round(capital * 1.1),
      },
      {
        year: currentYear + 2,
        type: 'MATURITY' as const,
        title: 'PP-MLD Maturity & Surplus Harvest',
        summary: 'Roll original principal + inflation floor back into Tier 1; send true surplus upward.',
        estimatedValueInr: Math.round(capital * 1.22),
      },
      {
        year: currentYear + 4,
        type: 'RECOVER_SEED' as const,
        title: 'Recover Original Seed from Growth Turbo',
        summary: 'Pull original invested cost after tax from surged Tier 3 positions back into The Vault.',
        estimatedValueInr: Math.round(capital * 1.52),
      },
      ...goals.map((g) => ({
        year: Math.max(currentYear + 1, g.targetYear),
        type: 'GOAL_FUNDED' as const,
        title: `Milestone Ready: ${g.title}`,
        summary: `Shift goal corpus cleanly into liquid Tier 1 Vault ahead of ${g.targetYear} payout.`,
        estimatedValueInr: Math.round(
          g.costTodayInr * Math.pow(1 + inflation, Math.max(1, g.targetYear - currentYear))
        ),
      })),
    ].sort((a, b) => a.year - b.year),
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================================
// IN-MEMORY MOCK CLIENT (Wave 1 Isolation & Unit/Component Tests)
// ============================================================================
const PRIMARY_MOCK_ADMIN_EMAIL = 'divyam096@gmail.com';

export function createMockPlatformClient(): PlatformApiClient {
  let offerings = [...SEED_OFFERINGS];
  let representatives = [...SEED_REPRESENTATIVES];
  let settings: PlatformSettings = { ...SEED_PLATFORM_SETTINGS };
  let session: AuthUserSession | null = null;
  const preferencesByUser = new Map<string, UserPreferences>();
  const plansByUser = new Map<string, ZeroInvestPlan>();
  const sharesByReportId = new Map<string, ReportShareConfig & { ownerUserId: string; ownerEmail: string }>();

  const loadPersistedSession = (): AuthUserSession | null => {
    if (session) return session;
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(MOCK_SESSION_STORAGE_KEY);
        if (raw) {
          session = JSON.parse(raw) as AuthUserSession;
          return session;
        }
      } catch {
        // ignore
      }
    }
    return null;
  };

  const requireSession = (): AuthUserSession => {
    const active = loadPersistedSession();
    if (!active) {
      throw new PlatformError({
        code: 'UNAUTHORIZED',
        message: 'Please sign in to access your private ZeroInvest plan.',
        status: 401,
      });
    }
    return active;
  };

  const requireAdmin = (): AuthUserSession => {
    const active = requireSession();
    if (!active.isAdmin) {
      throw new PlatformError({
        code: 'FORBIDDEN',
        message: 'Admin privileges are required to modify platform settings.',
        status: 403,
      });
    }
    return active;
  };

  return {
    async getSession() {
      return loadPersistedSession();
    },

    async signInWithEmail(email: string, name?: string) {
      const normalized = email.trim().toLowerCase();
      if (!normalized.includes('@')) {
        throw new PlatformError({
          code: 'VALIDATION_ERROR',
          message: 'Please enter a valid email address.',
          status: 400,
        });
      }
      const dynamicAdmins = new Set<string>([
        PRIMARY_MOCK_ADMIN_EMAIL,
        ...(settings.adminEmails ?? []).map((e) => e.trim().toLowerCase()),
      ]);
      const nextSession: AuthUserSession = {
        id: `user-${normalized.replace(/[^a-z0-9]/g, '-')}`,
        email: normalized,
        name: name?.trim() || normalized.split('@')[0],
        isAdmin: dynamicAdmins.has(normalized),
      };
      session = nextSession;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(MOCK_SESSION_STORAGE_KEY, JSON.stringify(nextSession));
      }

      // Automatically merge any saved guest Marketplace preferences into user account
      const guest = readGuestPreferences();
      const existing = preferencesByUser.get(nextSession.id) ?? {
        preferredOfferingIds: [],
        preferredInstrumentTypes: [],
        preferredPartners: [],
      };
      const merged = mergeUserPreferences(existing, guest);
      preferencesByUser.set(nextSession.id, merged);
      clearGuestPreferences();
      notifyMockState();
      return nextSession;
    },

    async signInWithGoogle() {
      return this.signInWithEmail('investor@zeroinvest.in', 'ZeroInvest Explorer');
    },

    async signOut() {
      session = null;
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(MOCK_SESSION_STORAGE_KEY);
      }
      notifyMockState();
    },

    async listOfferings(query?: OfferingsQuery): Promise<OfferingsResponse> {
      const filtered = filterOfferingsCatalog(offerings, query);
      return {
        offerings: filtered,
        total: filtered.length,
        asOfSummary: '2026-12-18',
      };
    },

    async getPreferences(): Promise<UserPreferences> {
      const active = loadPersistedSession();
      if (!active) {
        return readGuestPreferences();
      }
      return (
        preferencesByUser.get(active.id) ?? {
          preferredOfferingIds: [],
          preferredInstrumentTypes: [],
          preferredPartners: [],
        }
      );
    },

    async savePreferences(preferences: UserPreferences): Promise<UserPreferences> {
      const active = loadPersistedSession();
      if (!active) {
        return writeGuestPreferences(preferences);
      }
      const saved: UserPreferences = {
        ...preferences,
        updatedAt: new Date().toISOString(),
      };
      preferencesByUser.set(active.id, saved);
      notifyMockState();
      return saved;
    },

    async computePlan(input: ComputePlanRequest): Promise<ComputePlanResponse> {
      const active = requireSession();
      const prefs = input.preferences ?? (await this.getPreferences());
      const plan = buildMockPlan(active.id, { ...input, preferences: prefs }, offerings, settings);
      plan.id = `plan-${active.id}`;
      plansByUser.set(active.id, plan);

      const existingShare = sharesByReportId.get(plan.id);
      const share: ReportShareConfig = existingShare
        ? {
            reportId: existingShare.reportId,
            shareSlug: existingShare.shareSlug,
            accessMode: existingShare.accessMode,
            allowedEmails: existingShare.allowedEmails,
          }
        : {
            reportId: plan.id,
            shareSlug: `zi-${active.id.slice(0, 16)}`,
            accessMode: 'PRIVATE',
            allowedEmails: [],
          };

      sharesByReportId.set(plan.id, {
        ...share,
        ownerUserId: active.id,
        ownerEmail: active.email,
      });

      notifyMockState();
      return { plan, aiFallbackUsed: !input.useAi, share };
    },

    async getCurrentPlan(): Promise<CurrentPlanResponse> {
      const active = requireSession();
      const plan = plansByUser.get(active.id) ?? null;
      const shareEntry = plan ? sharesByReportId.get(plan.id) ?? null : null;
      return {
        plan,
        share: shareEntry
          ? {
              reportId: shareEntry.reportId,
              shareSlug: shareEntry.shareSlug,
              accessMode: shareEntry.accessMode,
              allowedEmails: shareEntry.allowedEmails,
            }
          : null,
      };
    },

    async saveCurrentPlan(plan: ZeroInvestPlan): Promise<CurrentPlanResponse> {
      const active = requireSession();
      const updated = { ...plan, userId: active.id, updatedAt: new Date().toISOString() };
      plansByUser.set(active.id, updated);
      let shareEntry = sharesByReportId.get(updated.id);
      if (!shareEntry) {
        shareEntry = {
          reportId: updated.id,
          shareSlug: `zi-${updated.id.slice(0, 16)}`,
          accessMode: 'PRIVATE',
          allowedEmails: [],
          ownerUserId: active.id,
          ownerEmail: active.email,
        };
        sharesByReportId.set(updated.id, shareEntry);
      }
      notifyMockState();
      return {
        plan: updated,
        share: {
          reportId: shareEntry.reportId,
          shareSlug: shareEntry.shareSlug,
          accessMode: shareEntry.accessMode,
          allowedEmails: shareEntry.allowedEmails,
        },
      };
    },

    async getReportBySlug(slug: string): Promise<SharedReportResponse> {
      const shareEntry = Array.from(sharesByReportId.values()).find((s) => s.shareSlug === slug);
      if (!shareEntry) {
        throw new PlatformError({
          code: 'NOT_FOUND',
          message: 'Report link not found.',
          status: 404,
        });
      }
      const active = loadPersistedSession();
      const isOwner = Boolean(active && active.id === shareEntry.ownerUserId);

      if (!isOwner) {
        if (shareEntry.accessMode === 'PRIVATE') {
          throw new PlatformError({
            code: 'FORBIDDEN',
            message: 'Access restricted — this report is currently Private to its owner.',
            status: 403,
          });
        }
        if (shareEntry.accessMode === 'RESTRICTED') {
          if (!active) {
            throw new PlatformError({
              code: 'UNAUTHORIZED',
              message: 'Sign in with an invited email address to view this restricted report.',
              status: 401,
            });
          }
          const allowed = shareEntry.allowedEmails.map((e) => e.toLowerCase());
          if (!allowed.includes(active.email.toLowerCase())) {
            throw new PlatformError({
              code: 'FORBIDDEN',
              message: 'Access restricted — ask the report owner to add your email.',
              status: 403,
            });
          }
        }
      }

      const plan = Array.from(plansByUser.values()).find((p) => p.id === shareEntry.reportId);
      if (!plan) {
        throw new PlatformError({
          code: 'NOT_FOUND',
          message: 'Underlying plan not found.',
          status: 404,
        });
      }

      return {
        plan,
        share: {
          reportId: shareEntry.reportId,
          shareSlug: shareEntry.shareSlug,
          accessMode: shareEntry.accessMode,
          allowedEmails: shareEntry.allowedEmails,
        },
        offerings,
        ownerEmail: shareEntry.ownerEmail,
        isOwner,
      };
    },

    async updateReportShare(
      reportId: string,
      update: UpdateReportShareRequest
    ): Promise<ReportShareConfig> {
      const active = requireSession();
      const shareEntry = sharesByReportId.get(reportId);
      if (!shareEntry) {
        throw new PlatformError({
          code: 'NOT_FOUND',
          message: 'Report share record not found.',
          status: 404,
        });
      }
      if (shareEntry.ownerUserId !== active.id) {
        throw new PlatformError({
          code: 'FORBIDDEN',
          message: 'Only the report owner can update sharing permissions.',
          status: 403,
        });
      }
      shareEntry.accessMode = update.accessMode;
      shareEntry.allowedEmails = Array.from(
        new Set(update.allowedEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))
      );
      notifyMockState();
      return {
        reportId: shareEntry.reportId,
        shareSlug: shareEntry.shareSlug,
        accessMode: shareEntry.accessMode,
        allowedEmails: shareEntry.allowedEmails,
      };
    },

    getReportPdfUrl(reportId: string): string {
      return `/api/reports/${encodeURIComponent(reportId)}/pdf`;
    },

    async listRepresentatives(): Promise<RepresentativesResponse> {
      const activeReps = representatives.filter((r) => r.isActive);
      const def = activeReps.find((r) => r.isDefault) ?? activeReps[0];
      return {
        representatives: activeReps,
        defaultCalIdUrl: def?.calIdUrl ?? settings.defaultCalIdUrl,
      };
    },

    async adminListRepresentatives(): Promise<Representative[]> {
      requireAdmin();
      return [...representatives];
    },

    async adminCreateRepresentative(input: CreateRepresentativeRequest): Promise<Representative> {
      requireAdmin();
      if (!input.calIdUrl.startsWith('https://')) {
        throw new PlatformError({
          code: 'VALIDATION_ERROR',
          message: 'Cal.id booking URL must start with https://',
          status: 400,
        });
      }
      if (input.isDefault) {
        representatives = representatives.map((r) => ({ ...r, isDefault: false }));
      }
      const created: Representative = {
        id: `rep-${Date.now()}`,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        roleTitle: input.roleTitle,
        calIdUrl: input.calIdUrl.trim(),
        isDefault: input.isDefault,
        isActive: input.isActive,
      };
      representatives.push(created);
      notifyMockState();
      return created;
    },

    async adminUpdateRepresentative(input: UpdateRepresentativeRequest): Promise<Representative> {
      requireAdmin();
      const idx = representatives.findIndex((r) => r.id === input.id);
      if (idx === -1) {
        throw new PlatformError({
          code: 'NOT_FOUND',
          message: 'Representative not found.',
          status: 404,
        });
      }
      const current = representatives[idx];
      const nextIsActive = input.isActive ?? current.isActive;
      const nextIsDefault = input.isDefault ?? current.isDefault;

      if (!nextIsActive && current.isDefault) {
        const otherActiveDefaults = representatives.filter(
          (r) => r.id !== current.id && r.isActive && r.isDefault
        );
        if (otherActiveDefaults.length === 0) {
          throw new PlatformError({
            code: 'CONFLICT',
            message: 'Assign another active default representative before deactivating the default advisor.',
            status: 409,
          });
        }
      }

      if (nextIsDefault) {
        representatives = representatives.map((r) =>
          r.id === current.id ? r : { ...r, isDefault: false }
        );
      }

      const updated: Representative = {
        ...current,
        ...input,
        isActive: nextIsActive,
        isDefault: nextIsDefault,
      };
      representatives[idx] = updated;
      notifyMockState();
      return updated;
    },

    async adminDeleteRepresentative(id: string): Promise<void> {
      requireAdmin();
      const target = representatives.find((r) => r.id === id);
      if (!target) {
        throw new PlatformError({
          code: 'NOT_FOUND',
          message: 'Representative not found.',
          status: 404,
        });
      }
      const remainingActive = representatives.filter((r) => r.id !== id && r.isActive);
      if (target.isDefault || remainingActive.length === 0) {
        throw new PlatformError({
          code: 'CONFLICT',
          message: 'Cannot remove the active default representative. Set another representative as default first.',
          status: 409,
        });
      }
      representatives = representatives.filter((r) => r.id !== id);
      notifyMockState();
    },

    async adminGetSettings(): Promise<PlatformSettings> {
      requireAdmin();
      return { ...settings };
    },

    async adminUpdateSettings(input: UpdatePlatformSettingsRequest): Promise<PlatformSettings> {
      requireAdmin();
      const nextAdminEmails = input.adminEmails
        ? Array.from(
            new Set([
              PRIMARY_MOCK_ADMIN_EMAIL,
              ...input.adminEmails.map((e) => e.trim().toLowerCase()).filter(Boolean),
            ])
          )
        : settings.adminEmails ?? [PRIMARY_MOCK_ADMIN_EMAIL];
      settings = {
        ...settings,
        ...input,
        adminEmails: nextAdminEmails,
        updatedAt: new Date().toISOString(),
      };
      notifyMockState();
      return { ...settings };
    },

    async adminUpdateOfferingFlags(input: AdminToggleOfferingRequest): Promise<Offering> {
      requireAdmin();
      const idx = offerings.findIndex((o) => o.id === input.offeringId);
      if (idx === -1) {
        throw new PlatformError({
          code: 'NOT_FOUND',
          message: 'Offering not found.',
          status: 404,
        });
      }
      const updated: Offering = {
        ...offerings[idx],
        ...(input.isSocialImpact !== undefined ? { isSocialImpact: input.isSocialImpact } : {}),
        ...(input.isMldPreferred !== undefined ? { isMldPreferred: input.isMldPreferred } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      };
      offerings[idx] = updated;
      notifyMockState();
      return updated;
    },
  };
}

// ============================================================================
// HTTP API CLIENT (Talks to M2 Next.js Route Handlers in Wave 2 / Live App)
// ============================================================================
async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let payload: { code?: string; message?: string; details?: Record<string, unknown>; retryable?: boolean } = {};
    try {
      payload = await res.json();
    } catch {
      // ignore non-json body
    }
    throw new PlatformError({
      code: payload.code ?? (res.status === 401 ? 'UNAUTHORIZED' : res.status === 403 ? 'FORBIDDEN' : 'INTERNAL_ERROR'),
      message: payload.message ?? `Request failed with status ${res.status}`,
      status: res.status,
      details: payload.details,
      retryable: payload.retryable ?? res.status >= 500,
    });
  }

  return (await res.json()) as T;
}

export function createHttpPlatformClient(): PlatformApiClient {
  return {
    async getSession() {
      const data = await apiFetch<{ session: AuthUserSession | null }>('/api/auth/session');
      if (data.session && getGuestPreferencesCount() > 0) {
        try {
          const guest = readGuestPreferences();
          await apiFetch<{ session: AuthUserSession }>('/api/auth/session', {
            method: 'POST',
            body: JSON.stringify({ provider: 'sync', guestPreferences: guest }),
          });
          clearGuestPreferences();
          notifyMockState();
        } catch {
          // non-blocking guest merge retry on next load
        }
      }
      return data.session;
    },

    async signInWithEmail(email: string, name?: string) {
      const guest = readGuestPreferences();
      const data = await apiFetch<{ session: AuthUserSession }>('/api/auth/session', {
        method: 'POST',
        body: JSON.stringify({ provider: 'email', email, name, guestPreferences: guest }),
      });
      clearGuestPreferences();
      notifyMockState();
      return data.session;
    },

    async signInWithGoogle() {
      const guest = readGuestPreferences();
      const data = await apiFetch<{ session: AuthUserSession }>('/api/auth/session', {
        method: 'POST',
        body: JSON.stringify({
          provider: 'google',
          email: 'investor@zeroinvest.in',
          name: 'ZeroInvest Explorer',
          guestPreferences: guest,
        }),
      });
      clearGuestPreferences();
      notifyMockState();
      return data.session;
    },

    async signOut() {
      await apiFetch<{ ok: boolean }>('/api/auth/session', { method: 'DELETE' });
      notifyMockState();
    },

    async listOfferings(query?: OfferingsQuery) {
      const params = new URLSearchParams();
      if (query?.tier !== undefined) params.set('tier', String(query.tier));
      if (query?.risk !== undefined) params.set('risk', query.risk);
      if (query?.maxMinTicket !== undefined) params.set('maxMinTicket', String(query.maxMinTicket));
      if (query?.minTicketFloor !== undefined) params.set('minTicketFloor', String(query.minTicketFloor));
      if (query?.maxLockinMonths !== undefined) params.set('maxLockinMonths', String(query.maxLockinMonths));
      if (query?.instrumentType !== undefined) params.set('instrumentType', query.instrumentType);
      if (query?.partner) params.set('partner', query.partner);
      if (query?.socialImpactOnly) params.set('socialImpactOnly', 'true');
      if (query?.currency) params.set('currency', query.currency);
      if (query?.q) params.set('q', query.q);
      const qs = params.toString();
      return apiFetch<OfferingsResponse>(`/api/offerings${qs ? `?${qs}` : ''}`);
    },

    async getPreferences() {
      const session = await this.getSession();
      if (!session) {
        return readGuestPreferences();
      }
      const data = await apiFetch<{ preferences: UserPreferences }>('/api/preferences');
      return data.preferences;
    },

    async savePreferences(preferences: UserPreferences) {
      const session = await this.getSession();
      if (!session) {
        return writeGuestPreferences(preferences);
      }
      const data = await apiFetch<{ preferences: UserPreferences }>('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify(preferences),
      });
      notifyMockState();
      return data.preferences;
    },

    async computePlan(input: ComputePlanRequest) {
      const res = await apiFetch<ComputePlanResponse>('/api/plans/compute', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      notifyMockState();
      return res;
    },

    async getCurrentPlan() {
      return apiFetch<CurrentPlanResponse>('/api/plans/current');
    },

    async saveCurrentPlan(plan: ZeroInvestPlan) {
      const res = await apiFetch<CurrentPlanResponse>('/api/plans/current', {
        method: 'PUT',
        body: JSON.stringify({ plan }),
      });
      notifyMockState();
      return res;
    },

    async getReportBySlug(slug: string) {
      return apiFetch<SharedReportResponse>(`/api/reports/${encodeURIComponent(slug)}`);
    },

    async updateReportShare(reportId: string, update: UpdateReportShareRequest) {
      const data = await apiFetch<{ share: ReportShareConfig }>(
        `/api/reports/${encodeURIComponent(reportId)}/share`,
        {
          method: 'PUT',
          body: JSON.stringify(update),
        }
      );
      notifyMockState();
      return data.share;
    },

    getReportPdfUrl(reportId: string) {
      return `/api/reports/${encodeURIComponent(reportId)}/pdf`;
    },

    async listRepresentatives() {
      return apiFetch<RepresentativesResponse>('/api/representatives');
    },

    async adminListRepresentatives() {
      const data = await apiFetch<{ representatives: Representative[] }>('/api/admin/representatives');
      return data.representatives;
    },

    async adminCreateRepresentative(input: CreateRepresentativeRequest) {
      const data = await apiFetch<{ representative: Representative }>('/api/admin/representatives', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      notifyMockState();
      return data.representative;
    },

    async adminUpdateRepresentative(input: UpdateRepresentativeRequest) {
      const data = await apiFetch<{ representative: Representative }>('/api/admin/representatives', {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      notifyMockState();
      return data.representative;
    },

    async adminDeleteRepresentative(id: string) {
      await apiFetch<{ ok: boolean }>(`/api/admin/representatives?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      notifyMockState();
    },

    async adminGetSettings() {
      const data = await apiFetch<{ settings: PlatformSettings }>('/api/admin/settings');
      return data.settings;
    },

    async adminUpdateSettings(input: UpdatePlatformSettingsRequest) {
      const data = await apiFetch<{ settings: PlatformSettings }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      notifyMockState();
      return data.settings;
    },

    async adminUpdateOfferingFlags(input: AdminToggleOfferingRequest) {
      const data = await apiFetch<{ offering: Offering }>('/api/admin/settings', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      notifyMockState();
      return data.offering;
    },
  };
}

let singletonMockClient: PlatformApiClient | null = null;
let singletonHttpClient: PlatformApiClient | null = null;
let clientModeOverride: 'mock' | 'http' | null = null;

export function setPlatformClientMode(mode: 'mock' | 'http' | null): void {
  clientModeOverride = mode;
}

export function resetMockPlatformClient(): PlatformApiClient {
  singletonMockClient = createMockPlatformClient();
  return singletonMockClient;
}

export function getPlatformClient(): PlatformApiClient {
  if (clientModeOverride === 'mock') {
    if (!singletonMockClient) singletonMockClient = createMockPlatformClient();
    return singletonMockClient;
  }
  if (clientModeOverride === 'http') {
    if (!singletonHttpClient) singletonHttpClient = createHttpPlatformClient();
    return singletonHttpClient;
  }
  if (
    process.env.VITEST ||
    process.env.NODE_ENV === 'test' ||
    process.env.NEXT_PUBLIC_USE_MOCKS === 'true'
  ) {
    if (!singletonMockClient) singletonMockClient = createMockPlatformClient();
    return singletonMockClient;
  }
  if (!singletonHttpClient) singletonHttpClient = createHttpPlatformClient();
  return singletonHttpClient;
}

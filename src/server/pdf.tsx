import React from 'react';
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from '@react-pdf/renderer';
import {
  MANDATORY_RISK_DISCLAIMER,
  Offering,
  Representative,
  ZeroInvestPlan,
} from '@/contracts/domain';

/**
 * Brand-Compliant ZeroInvest v2.0 PDF Generator
 * Uses safe ASCII currency labels ("INR") so built-in Helvetica/Courier PDF fonts
 * never render missing glyph boxes for the Unicode Rupee symbol.
 */

function formatPdfInr(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 10_000_000) {
    return `${sign}INR ${(abs / 10_000_000).toFixed(2)} Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}INR ${(abs / 100_000).toFixed(2)} L`;
  }
  return `${sign}INR ${Math.round(abs).toLocaleString('en-IN')}`;
}

function formatPdfPct(val: number, isDecimal = true): string {
  const pct = isDecimal ? val * 100 : val;
  const sign = pct > 0 ? '+' : pct < 0 ? '-' : '';
  return `${sign}${Math.abs(pct).toFixed(1)}%`;
}

const styles = StyleSheet.create({
  page: {
    backgroundColor: '#FFFFFF',
    padding: 32,
    fontFamily: 'Helvetica',
    color: '#1E1136',
    fontSize: 9,
  },
  heroBanner: {
    backgroundColor: '#2D1B4E',
    borderRadius: 16,
    padding: 24,
    marginBottom: 20,
  },
  eyebrow: {
    color: '#B397D9',
    fontSize: 8,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  heroTitle: {
    color: '#F5F2FA',
    fontSize: 20,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 6,
  },
  heroSubtitle: {
    color: '#E4DAF5',
    fontSize: 10,
    lineHeight: 1.4,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: '#3D2B5E',
    borderRadius: 10,
    padding: 10,
  },
  kpiLabel: {
    color: '#B397D9',
    fontSize: 7,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  kpiValue: {
    color: '#F5F2FA',
    fontFamily: 'Courier-Bold',
    fontSize: 11,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    color: '#2D1B4E',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E4DAF5',
    paddingBottom: 4,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#FAF8FD',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E4DAF5',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: '#F3EFFA',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  thText: {
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    color: '#6E5D8A',
    textTransform: 'uppercase',
  },
  mono: {
    fontFamily: 'Courier',
    fontSize: 8.5,
  },
  tierCard: {
    borderWidth: 1,
    borderColor: '#E4DAF5',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    backgroundColor: '#FAF8FD',
  },
  tierHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  tierName: {
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    color: '#2D1B4E',
  },
  tierMeta: {
    fontFamily: 'Courier-Bold',
    fontSize: 9.5,
    color: '#047857',
  },
  instrumentRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 7,
    marginTop: 5,
    borderWidth: 1,
    borderColor: '#F3EFFA',
  },
  footer: {
    marginTop: 18,
    borderTopWidth: 1,
    borderTopColor: '#E4DAF5',
    paddingTop: 10,
    fontSize: 7.5,
    color: '#6E5D8A',
    lineHeight: 1.4,
  },
});

export interface ZeroInvestPdfDocumentProps {
  plan: ZeroInvestPlan;
  offerings: Offering[];
  ownerEmail: string;
  representative?: Representative;
}

export function ZeroInvestPdfDocument({
  plan,
  offerings,
  ownerEmail,
  representative,
}: ZeroInvestPdfDocumentProps) {
  const offeringMap = new Map(offerings.map((o) => [o.id, o]));
  const totalCapital = plan.profile.investableCapitalInr;

  return (
    <Document
      title="ZeroInvest Passive Investment Plan"
      author="ZeroInvest"
      subject="Personalised Three-Tier Passive Wealth Plan"
    >
      <Page size="A4" style={styles.page}>
        {/* Deep Royal Purple Header Anchor */}
        <View style={styles.heroBanner}>
          <Text style={styles.eyebrow}>CALM WEALTH · ZERO COMPROMISE</Text>
          <Text style={styles.heroTitle}>ZeroInvest Passive Investment Plan</Text>
          <Text style={styles.heroSubtitle}>
            Prepared for {ownerEmail} · Secure your foundation first, then move upwards with minimal intervention.
          </Text>

          <View style={styles.kpiRow}>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Investable Capital</Text>
              <Text style={styles.kpiValue}>{formatPdfInr(totalCapital)}</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Monthly Surplus</Text>
              <Text style={styles.kpiValue}>{formatPdfInr(plan.profile.monthlyInvestableInr)}</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Vault Reserve</Text>
              <Text style={styles.kpiValue}>{formatPdfInr(plan.basicNeedsReserveInr)}</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Inflation Aim</Text>
              <Text style={styles.kpiValue}>{formatPdfPct(plan.inflationRate)}</Text>
            </View>
          </View>
        </View>

        {/* Eligibility Note (when Accredited Investor or NRI detected) */}
        {plan.profile.isAccredited || plan.profile.isNri ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Investor Eligibility & Route Notes</Text>
            {plan.profile.isAccredited ? (
              <Text style={{ fontSize: 9, lineHeight: 1.4, color: '#3F3457', marginBottom: 4 }}>
                SEBI Accredited Investor Eligibility: Automatically detected from your declared
                income/liquid assets. Unlocks INR 1 L minimum entry for Specialised Investment
                Funds (SIFs) in your plan, subject to standard SEBI accreditation KYC at onboarding.
              </Text>
            ) : null}
            {plan.profile.isNri ? (
              <Text style={{ fontSize: 9, lineHeight: 1.4, color: '#3F3457', marginBottom: 4 }}>
                NRI / Global Indian Route: Unlocks GIFT City and USD-denominated sleeves alongside
                domestic INR allocations, subject to FEMA/NRE/NRO documentation. Market-Linked
                Debentures (MLDs) are automatically excluded because they are unavailable to NRIs
                irrespective of NRE or NRO status.
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Instrument & Ticket-Size Plain-English Guide */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Instrument & Ticket-Size Guide</Text>
          <Text style={{ fontSize: 8.5, lineHeight: 1.4, color: '#3F3457', marginBottom: 3 }}>
            Under INR 1 L (Mutual Funds & ETFs): Daily liquidity starting from INR 1,000-5,000 for safety reserves and index exposure.
          </Text>
          <Text style={{ fontSize: 8.5, lineHeight: 1.4, color: '#3F3457', marginBottom: 3 }}>
            INR 1 L - INR 25 L (PP-MLDs & Social Impact): Principal-Protected MLDs (Resident Indians only) and Northern Arc Social Impact debt.
          </Text>
          <Text style={{ fontSize: 8.5, lineHeight: 1.4, color: '#3F3457', marginBottom: 3 }}>
            INR 10 L+ (SIFs, INR 1 L if Accredited) & INR 50 L - 1 Cr+ (PMS & AIFs): Hedged long-short funds and institutional mandates.
          </Text>
        </View>

        {/* Life Goals Breakdown Table */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Inflation-Adjusted Life Goals</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.thText, { flex: 2.2 }]}>Goal</Text>
            <Text style={[styles.thText, { flex: 1.1 }]}>Today</Text>
            <Text style={[styles.thText, { flex: 1.2 }]}>Future Need</Text>
            <Text style={[styles.thText, { flex: 0.7 }]}>Years</Text>
            <Text style={[styles.thText, { flex: 0.8 }]}>Tier</Text>
          </View>
          {(plan.goalBreakdowns ?? []).map((gb) => (
            <View key={gb.goalId} style={styles.tableRow}>
              <Text style={{ flex: 2.2, fontFamily: 'Helvetica-Bold' }}>{gb.title}</Text>
              <Text style={[styles.mono, { flex: 1.1 }]}>{formatPdfInr(gb.costTodayInr)}</Text>
              <Text style={[styles.mono, { flex: 1.2 }]}>{formatPdfInr(gb.futureNeedInr)}</Text>
              <Text style={[styles.mono, { flex: 0.7 }]}>{gb.yearsLeft}y</Text>
              <Text style={[styles.mono, { flex: 0.8 }]}>Tier {gb.assignedTier}</Text>
            </View>
          ))}
        </View>

        {/* Three-Tier Allocation & Selected Instruments */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Three-Tier Allocation & Selected Instruments</Text>
          {plan.tiers.map((tier) => (
            <View key={tier.tier} style={styles.tierCard}>
              <View style={styles.tierHeader}>
                <Text style={styles.tierName}>{tier.label}</Text>
                <Text style={styles.tierMeta}>
                  {formatPdfInr(tier.allocatedInr)} ·{' '}
                  {formatPdfPct(tier.expectedReturnMin)}
                  {tier.expectedReturnMax ? ` to ${formatPdfPct(tier.expectedReturnMax)}` : '+'}
                </Text>
              </View>
              {tier.instruments.length === 0 ? (
                <Text style={{ color: '#6E5D8A', fontSize: 8 }}>
                  INR 0 allocated to this tier under your current foundation & comfort settings.
                </Text>
              ) : (
                tier.instruments.map((inst) => {
                  const off = offeringMap.get(inst.offeringId);
                  return (
                    <View key={inst.offeringId} style={styles.instrumentRow}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 8.5, maxWidth: 340 }}>
                          {off?.name ?? inst.offeringId}
                        </Text>
                        <Text style={styles.mono}>{formatPdfInr(inst.allocatedInr)}</Text>
                      </View>
                      <Text style={{ color: '#6E5D8A', fontSize: 7.5, marginTop: 2 }}>
                        {off?.partner ?? 'ZeroInvest Partner'} · Mode: {inst.selectionMode}
                        {inst.badges.length > 0 ? ` · ${inst.badges.join(', ')}` : ''}
                      </Text>
                      <Text style={{ color: '#3D2B5E', fontSize: 7.5, marginTop: 2, lineHeight: 1.3 }}>
                        {inst.rationale}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>
          ))}
        </View>

        {/* Projected Monitoring & Rebalancing Roadmap */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>3. Year-by-Year Money Roadmap</Text>
          {plan.roadmapEvents.slice(0, 8).map((ev, idx) => (
            <View key={`${ev.year}-${ev.type}-${idx}`} style={styles.tableRow}>
              <Text style={[styles.mono, { width: 42, fontFamily: 'Courier-Bold' }]}>{ev.year}</Text>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={{ fontFamily: 'Helvetica-Bold', fontSize: 8.5 }}>
                  {ev.title}
                </Text>
                <Text style={{ color: '#6E5D8A', fontSize: 7.5, marginTop: 1 }}>{ev.summary}</Text>
                {ev.actionNote ? (
                  <Text style={{ color: '#2D1B4E', fontSize: 7.5, marginTop: 2 }}>
                    What to do: {ev.actionNote}
                  </Text>
                ) : null}
              </View>
              <View style={{ width: 125, alignItems: 'flex-end' }}>
                {ev.estimatedValueInr !== undefined ? (
                  <Text style={[styles.mono, { fontSize: 7.5, textAlign: 'right' }]}>
                    {ev.valueLabel ?? 'Milestone'}: {formatPdfInr(ev.estimatedValueInr)}
                  </Text>
                ) : null}
                {ev.projectedPortfolioValueInr !== undefined ? (
                  <Text style={[styles.mono, { fontSize: 7.5, color: '#1F7A4D', textAlign: 'right', marginTop: 1 }]}>
                    Est. Portfolio: {formatPdfInr(ev.projectedPortfolioValueInr)}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>

        {/* Representative Handoff & Mandatory Risk Disclaimer */}
        <View style={styles.footer}>
          <Text style={{ fontFamily: 'Helvetica-Bold', color: '#2D1B4E', marginBottom: 3 }}>
            Connect with a ZeroInvest Representative:{' '}
            {representative ? `${representative.name} (${representative.email})` : 'Divyam Malay Shah'} ·{' '}
            {representative?.calIdUrl ?? 'https://cal.id/divyam/discovery-call'}
          </Text>
          <Text style={{ fontFamily: 'Helvetica-Bold', color: '#3D2B5E', marginBottom: 2 }}>
            {MANDATORY_RISK_DISCLAIMER}
          </Text>
          <Text>
            Return figures represent long-term design aims and historical factsheet references, not guaranteed returns. Generated on {new Date(plan.updatedAt).toISOString().slice(0, 10)}.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderPlanPdfBuffer(props: ZeroInvestPdfDocumentProps): Promise<Buffer> {
  const doc = React.createElement(ZeroInvestPdfDocument, props);
  // Cast element type to match renderToBuffer's DocumentProps generic under React 19 types
  const buffer = await renderToBuffer(doc as unknown as Parameters<typeof renderToBuffer>[0]);
  return Buffer.from(buffer);
}

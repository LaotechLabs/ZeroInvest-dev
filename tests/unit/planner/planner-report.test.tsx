import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AuthGatePage from '@/app/auth/page';
import { PlannerWorkspace } from '@/components/planner';
import { ReportView } from '@/components/report';
import {
  clearGuestPreferences,
  EXAMPLE_LIFE_GOALS,
  EXAMPLE_USER_PROFILE,
  resetMockPlatformClient,
  SEED_OFFERINGS,
  SEED_REPRESENTATIVES,
  writeGuestPreferences,
} from '@/contracts/mocks';

const pushMock = vi.fn();
const stableRouter = { push: pushMock };
const stableSearchParams = new URLSearchParams('?next=/planner');
vi.mock('next/navigation', () => ({
  useSearchParams: () => stableSearchParams,
  usePathname: () => '/planner',
  useRouter: () => stableRouter,
}));

describe('Module M3: Auth Gate, Planner, Tier Drawer & Report UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGuestPreferences();
    resetMockPlatformClient();
    pushMock.mockReset();
  });

  it('shows guest preference carryover badge on S2a Auth Gate', async () => {
    writeGuestPreferences({
      preferredOfferingIds: ['abans-mld-series-175', 'northern-arc-money-market-alpha-fund'],
      preferredInstrumentTypes: [],
      preferredPartners: [],
    });

    render(<AuthGatePage />);
    await waitFor(() => {
      expect(screen.getByTestId('guest-pref-carryover-badge')).toHaveTextContent(
        /2 Marketplace Preferences ready to merge/i
      );
    });
  });

  it('quick-fills example profile, supports 5s Undo on goal removal, computes plan, and opens S4 Tier Drawer', async () => {
    const client = resetMockPlatformClient();
    await client.signInWithEmail('planner@example.com', 'Planner User');

    render(<PlannerWorkspace client={client} skipAuthRedirect />);

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /Try an example profile/i }).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole('button', { name: /Try an example profile/i })[0]);

    // Step 1 is visible; Step 2 & Step 3 are not visible yet
    expect(screen.getByTestId('planner-step-1')).toBeInTheDocument();
    expect(screen.queryByTestId('planner-step-2')).not.toBeInTheDocument();
    expect(screen.queryByTestId('planner-step-3')).not.toBeInTheDocument();

    // Advance to Step 2 (Life Goals)
    fireEvent.click(screen.getByRole('button', { name: /Next: Add Your Life Goals/i }));
    expect(screen.getByTestId('planner-step-2')).toBeInTheDocument();
    expect(screen.getByText("Daughter's Higher Education")).toBeInTheDocument();

    // Remove goal -> Undo toast restores it
    fireEvent.click(screen.getByRole('button', { name: /Remove goal European Family Travel/i }));
    const toast = await screen.findByTestId('goal-undo-toast');
    expect(toast).toHaveTextContent(/Removed “European Family Travel”/i);
    fireEvent.click(within(toast).getByRole('button', { name: /Restore Goal/i }));
    expect(screen.getByText('European Family Travel')).toBeInTheDocument();

    // Advance to Step 3 (AI Planner Chat)
    fireEvent.click(screen.getByRole('button', { name: /Next: AI Planner Chat/i }));
    expect(await screen.findByTestId('planner-step-3')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('ai-planner-chat').textContent?.length).toBeGreaterThan(20);
    });

    // Build plan -> Click Tier 1 card -> Drawer opens
    fireEvent.click(screen.getByRole('button', { name: /Build My ZeroInvest Plan/i }));
    await waitFor(() => {
      expect(screen.getByTestId('planner-results-view')).toBeInTheDocument();
      expect(screen.getByTestId('post-plan-ai-chat')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('tier-card-1'));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText(/Underlying Instruments/i)).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: /Customize in Marketplace/i })).toBeInTheDocument();
  });

  it('requires privacy confirmation when switching report to PUBLIC and supports one-click advisor access grant', async () => {
    const client = resetMockPlatformClient();
    await client.signInWithEmail('owner@example.com', 'Owner');
    const computed = await client.computePlan({
      profile: EXAMPLE_USER_PROFILE,
      goals: EXAMPLE_LIFE_GOALS,
      useAi: false,
    });
    const onUpdateShare = vi.fn().mockResolvedValue(undefined);

    render(
      <ReportView
        plan={computed.plan}
        share={computed.share!}
        offerings={SEED_OFFERINGS}
        representatives={SEED_REPRESENTATIVES}
        defaultCalIdUrl="https://cal.id/divyam/discovery-call"
        pdfUrl={`/api/reports/${computed.plan.id}/pdf`}
        ownerEmail="owner@example.com"
        isOwner
        onUpdateShare={onUpdateShare}
      />
    );

    // One-click grant advisor access
    fireEvent.click(
      screen.getByRole('button', { name: /Grant Advisor View Access to My Report/i })
    );
    await waitFor(() => {
      expect(onUpdateShare).toHaveBeenCalledWith('RESTRICTED', ['divyam096@gmail.com']);
    });

    // Open Share modal & verify PUBLIC privacy confirmation warning
    fireEvent.click(screen.getByRole('button', { name: /Share Report/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Public — Anyone with the link/i }));
    expect(within(dialog).getByTestId('public-privacy-confirmation')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /Yes, make link Public/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Save Permissions/i }));
    await waitFor(() => {
      expect(onUpdateShare).toHaveBeenCalledWith('PUBLIC', []);
    });
  });

  it('auto-determines SEBI Accredited Investor eligibility from plain-English income details and notes it in the report', async () => {
    const client = resetMockPlatformClient();
    await client.signInWithEmail('hnw@example.com', 'HNW User');

    render(<PlannerWorkspace client={client} skipAuthRedirect />);

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /Try an example profile/i }).length).toBeGreaterThan(0);
    });

    // Jargon checkboxes must not appear in intake
    expect(screen.queryByText(/Accredited Investor \(₹1 L SIF access\)/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/My Basic Needs Foundation is already secured/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Allow Conscious Growth Turbo Acceleration/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Try an example profile/i })[0]);

    // Select ₹2 Crore+ income / ₹7.5 Crore+ net worth, NRI status, and monthly expenses in plain English
    fireEvent.change(screen.getByLabelText(/Estimated Monthly Household Expenses/i), {
      target: { value: '80000' },
    });
    fireEvent.change(screen.getByLabelText(/Annual Income or Net Worth/i), {
      target: { value: '2CR_PLUS' },
    });
    fireEvent.change(screen.getByLabelText(/Residency Status/i), {
      target: { value: 'NRI' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Next: Add Your Life Goals/i }));
    fireEvent.click(screen.getByRole('button', { name: /Next: AI Planner Chat/i }));
    await waitFor(() => {
      expect(screen.getByTestId('planner-step-3')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Build My ZeroInvest Plan/i }));
    await waitFor(() => {
      expect(screen.getByTestId('planner-results-view')).toBeInTheDocument();
    });

    const current = await client.getCurrentPlan();
    expect(current.plan?.profile.isAccredited).toBe(true);
    expect(current.plan?.profile.isNri).toBe(true);

    // Render ReportView with the computed plan and verify eligibility notice
    render(
      <ReportView
        plan={current.plan!}
        share={current.share!}
        offerings={SEED_OFFERINGS}
        representatives={SEED_REPRESENTATIVES}
        defaultCalIdUrl="https://cal.id/divyam/discovery-call"
        pdfUrl={`/api/reports/${current.plan!.id}/pdf`}
        ownerEmail="hnw@example.com"
        isOwner
      />
    );

    const notice = screen.getByTestId('investor-eligibility-notice');
    expect(notice).toHaveTextContent(/SEBI Accredited Investor Eligibility/i);
    expect(notice).toHaveTextContent(/₹1 L minimum entry/i);
    expect(notice).toHaveTextContent(/NRI \/ Global Indian Route/i);
  });
});

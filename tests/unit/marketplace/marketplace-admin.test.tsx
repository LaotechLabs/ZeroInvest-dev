import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MarketplaceExplorer } from '@/components/marketplace';
import { AdminWorkspace } from '@/components/admin';
import {
  clearGuestPreferences,
  resetMockPlatformClient,
} from '@/contracts/mocks';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(''),
  usePathname: () => '/marketplace',
  useRouter: () => ({ push: vi.fn() }),
}));

describe('Module M4: Open Marketplace, Comparison & Admin UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGuestPreferences();
    resetMockPlatformClient();
  });

  it('opens Marketplace without login, filters sub-₹1L Mutual Funds and Social Impact, and recovers from 0 matches', async () => {
    const client = resetMockPlatformClient();
    render(<MarketplaceExplorer client={client} />);

    // Wait for offerings to load in default Table View
    await waitFor(() => {
      expect(screen.getByTestId('marketplace-offering-table')).toBeInTheDocument();
      expect(
        screen.getByText(/Abans Dual Advantage PP-MLD \(Series 175\)/i)
      ).toBeInTheDocument();
    });

    // Sort by Min Ticket and verify Table -> Cards toggle works
    fireEvent.click(screen.getByRole('button', { name: /Min Ticket/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Cards$/i }));
    expect(screen.queryByTestId('marketplace-offering-table')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Table$/i }));
    expect(screen.getByTestId('marketplace-offering-table')).toBeInTheDocument();

    // Instrument Type filter is present by default and Money's Job filter is removed
    expect(screen.getByLabelText(/Instrument Type/i)).toBeInTheDocument();
    expect(screen.queryByText(/Money's Job:/i)).not.toBeInTheDocument();

    // Filter Under ₹1 Lakh — includes sub-₹1L Mutual Funds AND MLDs across all ticket categories
    fireEvent.click(screen.getByRole('button', { name: /^Under ₹1 Lakh$/i }));
    await waitFor(() => {
      expect(screen.getByText(/HDFC Liquid Fund/i)).toBeInTheDocument();
      expect(
        screen.getByText(/Abans Dual Advantage PP-MLD \(Series 175\)/i)
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/Northern Arc Money Market Alpha Fund/i)
      ).not.toBeInTheDocument();
    });

    // Combine with Social Impact Priority -> 0 matches helpful empty state
    fireEvent.click(screen.getByRole('button', { name: /Social Impact Priority/i }));
    await waitFor(() => {
      expect(screen.getByTestId('zero-match-empty-state')).toBeInTheDocument();
    });

    // One-click recovery
    fireEvent.click(screen.getByRole('button', { name: /Show eligible Mutual Funds & MLDs/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Abans Dual Advantage PP-MLD \(Series 175\)/i)
      ).toBeInTheDocument();
    });
  });

  it('opens S6 side-by-side comparison modal and saves/clears guest preferences with Undo', async () => {
    const client = resetMockPlatformClient();
    render(<MarketplaceExplorer client={client} />);

    await waitFor(() => {
      expect(screen.getByText(/Compare Popular Cross-Category Mix/i)).toBeInTheDocument();
    });

    // Launch Popular Cross-Category Mix modal
    fireEvent.click(screen.getByRole('button', { name: /Compare Popular Cross-Category Mix/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Side-by-Side Across Every Asset Class/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Foundation Anchor Pick/i)).toBeInTheDocument();

    // Save preference inside comparison modal
    const saveButtons = within(dialog).getAllByRole('button', {
      name: /Save to My Preferences/i,
    });
    fireEvent.click(saveButtons[0]);

    // Close modal and verify guest preference bar + Undo on clear
    fireEvent.click(screen.getByRole('button', { name: /Close comparison view/i }));
    const prefBar = await screen.findByTestId('saved-preferences-bar');
    expect(prefBar).toHaveTextContent(/1 Preference Saved/i);

    fireEvent.click(within(prefBar).getByRole('button', { name: /Clear Preferences/i }));
    const toast = await screen.findByTestId('marketplace-undo-toast');
    expect(toast).toHaveTextContent(/Cleared 1 saved preference/i);

    fireEvent.click(within(toast).getByRole('button', { name: /Undo/i }));
    await waitFor(() => {
      expect(screen.getByTestId('saved-preferences-bar')).toHaveTextContent(/1 Preference Saved/i);
    });
  });

  it('blocks non-admins with 403 and lets admins validate/add reps while protecting default rep', async () => {
    const client = resetMockPlatformClient();
    await client.signInWithEmail('user@example.com', 'Regular User');
    const { unmount } = render(<AdminWorkspace client={client} />);

    await waitFor(() => {
      expect(screen.getByTestId('admin-403-notice')).toBeInTheDocument();
    });
    unmount();

    // Now sign in as authorized admin
    await client.signInWithEmail('divyam096@gmail.com', 'Divyam Malay Shah');
    render(<AdminWorkspace client={client} />);

    await waitFor(() => {
      expect(screen.getByText('Divyam Malay Shah')).toBeInTheDocument();
    });

    // Reject non-https URL
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Ananya Mehta' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'ananya@zeroinvest.in' },
    });
    fireEvent.change(screen.getByLabelText(/^Cal\.id Booking URL \(https:\/\/\)$/i), {
      target: { value: 'http://insecure.example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Representative/i }));
    await waitFor(() => {
      expect(screen.getByText(/must start with https:\/\//i)).toBeInTheDocument();
    });

    // Valid https URL succeeds
    fireEvent.change(screen.getByLabelText(/^Cal\.id Booking URL \(https:\/\/\)$/i), {
      target: { value: 'https://cal.id/ananya/discovery-call' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Representative/i }));
    await waitFor(() => {
      expect(screen.getByText('Ananya Mehta')).toBeInTheDocument();
    });

    // Attempting to delete active default rep triggers safeguard error
    fireEvent.click(screen.getByRole('button', { name: /Delete Divyam Malay Shah/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    await waitFor(() => {
      expect(screen.getByText(/Cannot remove the active default representative/i)).toBeInTheDocument();
    });
  });
});

import { expect, test } from '@playwright/test';

test.describe('ZeroInvest Platform — UEP Journeys 1–4', () => {
  test('Journey 1: Guest Marketplace discovery -> Compare -> Save preference -> Auth merge -> Planner & S4 Tier Drawer', async ({
    page,
  }) => {
    // 1. Open Marketplace without login
    await page.goto('/marketplace');
    await expect(
      page.getByText(/Every investment class explained and compared in plain English/i)
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Beat Bank FDs Safely/i })
    ).toBeVisible();

    // 2. Filter Under ₹1 Lakh (includes MFs & MLDs)
    await page.getByRole('button', { name: /^Under ₹1 Lakh$/i }).click();
    await expect(page.getByText(/HDFC Liquid Fund/i).first()).toBeVisible();

    // 3. Combine with Social Impact Priority -> 0-match helpful recovery
    await page.getByRole('button', { name: /Social Impact Priority/i }).click();
    await expect(page.getByTestId('zero-match-empty-state')).toBeVisible();
    await page.getByRole('button', { name: /Show eligible Mutual Funds & MLDs/i }).click();

    // 4. Open Popular Cross-Category Mix comparison modal & save preference
    await page
      .getByRole('button', { name: /Compare Popular Cross-Category Mix/i })
      .click();
    const compareDialog = page.getByRole('dialog');
    await expect(
      compareDialog.getByText(/Side-by-Side Across Every Asset Class/i)
    ).toBeVisible();
    await compareDialog
      .getByRole('button', { name: /Save to My Preferences/i })
      .first()
      .click();
    await compareDialog.getByRole('button', { name: /Close comparison view/i }).click();

    // 5. Carry saved guest preferences into Auth Gate
    const prefBar = page.getByTestId('saved-preferences-bar');
    await expect(prefBar).toContainText(/1 Preference Saved/i);
    await prefBar.getByRole('link', { name: /Build Plan with My Preferences/i }).click();

    await expect(page).toHaveURL(/\/auth\?next=\/planner/);
    await expect(page.getByTestId('guest-pref-carryover-badge')).toContainText(
      /1 Marketplace Preference ready to merge/i
    );

    // 6. Sign in via Everyday Saver demo profile -> routes to Planner
    await page.getByRole('button', { name: /Everyday Saver/i }).click();
    await expect(page).toHaveURL(/\/planner/);

    // 7. Quick-fill example profile, step through 1 -> 2 -> 3 (AI Planner Chat), compute plan & inspect S4 Tier Drawer
    await page
      .getByRole('button', { name: /Try an example profile/i })
      .first()
      .click();
    await expect(page.getByTestId('planner-step-1')).toBeVisible();
    await expect(page.getByTestId('planner-step-2')).toHaveCount(0);
    await page.getByRole('button', { name: /Next: Add Your Life Goals/i }).click();
    await expect(page.getByTestId('planner-step-2')).toBeVisible();
    await page.getByRole('button', { name: /Next: AI Planner Chat/i }).click();
    await expect(page.getByTestId('planner-step-3')).toBeVisible();
    await page.getByRole('button', { name: /Build My ZeroInvest Plan/i }).click();
    await expect(page.getByTestId('planner-results-view')).toBeVisible();

    await page.getByTestId('tier-card-1').click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByText(/Underlying Instruments/i)).toBeVisible();
    await expect(
      drawer.getByRole('link', { name: /Customize in Marketplace/i })
    ).toBeVisible();
  });

  test('Journeys 2 & 3: Report PDF export, Cal.id CTA, and Docs-style PRIVATE/PUBLIC share enforcement', async ({
    page,
    context,
  }) => {
    // Sign in and create a plan
    await page.goto('/auth?next=/planner');
    await page.getByRole('button', { name: /HNI Investor/i }).click();
    await expect(page).toHaveURL(/\/planner/);
    await page
      .getByRole('button', { name: /Try an example profile/i })
      .first()
      .click();
    await page.getByRole('button', { name: /Next: Add Your Life Goals/i }).click();
    await page.getByRole('button', { name: /Next: AI Planner Chat/i }).click();
    await page.getByRole('button', { name: /Build My ZeroInvest Plan/i }).click();
    await expect(page.getByTestId('planner-results-view')).toBeVisible();

    // Navigate to Owner Report S7
    await page
      .getByRole('link', { name: /View & Share Personalised Report/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/reports/);
    await expect(page.getByText(/Your Personalised Wealth Roadmap/i)).toBeVisible();

    // Verify Cal.id default booking link
    const calLink = page.getByRole('link', { name: /Book Discovery Call on Cal\.id/i });
    await expect(calLink).toHaveAttribute(
      'href',
      'https://cal.id/divyam/discovery-call'
    );

    // Verify live PDF generation endpoint streams application/pdf bytes
    const pdfResponse = await page.request.get('/api/reports/plan-user-hni-zeroinvest-in/pdf');
    expect(pdfResponse.status()).toBe(200);
    expect(pdfResponse.headers()['content-type']).toBe('application/pdf');
    const pdfBody = await pdfResponse.body();
    expect(pdfBody.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Capture share URL from Share modal (default PRIVATE)
    await page.getByRole('button', { name: /Share Report/i }).click();
    const shareModal = page.getByRole('dialog');
    const shareUrlText = (await shareModal.locator('span.font-mono').first().textContent())?.trim();
    expect(shareUrlText).toContain('/reports/zi-');
    const sharePath = new URL(shareUrlText!).pathname;

    // Guest in fresh browser context must be blocked when report is PRIVATE
    const guestContext = await context.browser()!.newContext();
    const guestPage = await guestContext.newPage();
    await guestPage.goto(sharePath);
    await expect(guestPage.getByTestId('shared-report-restricted')).toBeVisible();

    // Owner switches to PUBLIC after explicit privacy confirmation
    await shareModal
      .getByRole('button', { name: /Public — Anyone with the link/i })
      .click();
    await expect(
      shareModal.getByTestId('public-privacy-confirmation')
    ).toBeVisible();
    await shareModal.getByRole('button', { name: /Yes, make link Public/i }).click();
    await shareModal.getByRole('button', { name: /Save Permissions/i }).click();
    await expect(shareModal).toBeHidden();

    // Now guest can read the shared PUBLIC report
    await guestPage.goto(sharePath);
    await expect(guestPage.getByText(/Your Personalised Wealth Roadmap/i)).toBeVisible();
    await guestContext.close();
  });

  test('Journey 4: Admin 403 block for non-admin and authorized representative creation', async ({
    page,
  }) => {
    // 1. Non-admin sees 403 notice
    await page.goto('/admin');
    await expect(page.getByTestId('admin-403-notice')).toBeVisible();

    // 2. Sign in as authorized admin
    await page.getByRole('link', { name: /Sign In as Admin/i }).click();
    await page.getByRole('button', { name: /Admin \(divyam096@gmail\.com\)/i }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByText('Divyam Malay Shah').first()).toBeVisible();

    // 3. Add a new representative
    await page.getByLabel(/Full Name/i).fill('Rohan Kulkarni');
    await page.getByLabel(/Email Address/i).fill('rohan@zeroinvest.in');
    await page
      .getByLabel(/^Cal\.id Booking URL \(https:\/\/\)$/i)
      .fill('https://cal.id/rohan/discovery-call');
    await page.getByRole('button', { name: /Save Representative/i }).click();
    await expect(page.getByText('Rohan Kulkarni', { exact: true })).toBeVisible();
  });
});

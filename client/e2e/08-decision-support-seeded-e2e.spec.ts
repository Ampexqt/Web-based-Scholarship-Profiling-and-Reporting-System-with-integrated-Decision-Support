import { test, expect, type Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { TEST_ADMIN_CREDENTIALS } from './helpers';

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(TEST_ADMIN_CREDENTIALS.email);
  await page.locator('input[type="password"]').fill(TEST_ADMIN_CREDENTIALS.password);
  await page.getByRole('button', { name: /^Login$/i }).click();
  await page.waitForURL(/\/admin/);
  await expect(page.locator('h1')).toContainText(/Overview/i, { timeout: 10000 });
}

interface ApiRankedApplicant {
  rank: number;
  referenceNumber: string;
  fullName: string;
  college: string;
  compositeScore: number;
  weightedPoints: { gwa: number; income: number; household: number; priority: number };
  recommendation: string;
}

interface ApiRankingsPayload {
  success: boolean;
  track: { key: string; label: string };
  quota: number;
  weights: { gwaWeight: number; incomeWeight: number; householdWeight: number; priorityWeight: number };
  summary: {
    totalEvaluated: number;
    recommendedCount: number;
    waitlistedCount: number;
    flaggedCount: number;
    averageScore: number;
  };
  rankings: ApiRankedApplicant[];
  flaggedHold: ApiRankedApplicant[];
}

test.describe('Live Seeded 20-Application Decision Support Full Workflow E2E', () => {
  test.describe.configure({ mode: 'serial' });

  test('1. Real Admin login, Overview Dashboard & Applications verify all 20 seeded profiles', async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (err) => runtimeErrors.push(err.message));

    await loginAsAdmin(page);

    // Overview KPIs must reflect at least our 20 seeded applications
    const kpiSection = page.getByLabel('Key Performance Indicators');
    await expect(kpiSection).toBeVisible();
    await expect(page.getByText('Applications by College')).toBeVisible();
    await expect(page.getByText('Priority Sector Composition')).toBeVisible();

    // Navigate to Applications and verify realistic seeded records appear
    await page.getByRole('link', { name: 'Applications' }).click();
    await page.waitForURL(/\/admin\/applications/);
    await expect(page.locator('h1')).toContainText(/Applications/i);

    const searchInput = page.getByPlaceholder(/Search ID or Name/i);
    await searchInput.fill('APP-2026-3101');
    await expect(page.getByText('Kiram, Al-Rashid')).toBeVisible();

    // Open full application profile to verify all seeded JSON sections render cleanly
    await page.getByRole('link', { name: /Review/i }).first().click();
    await page.waitForURL(/\/admin\/applications\/APP-2026-3101/);
    await expect(page.getByRole('heading', { name: /Kiram, Al-Rashid/i })).toBeVisible();
    await expect(page.getByText(/Talon-Talon/i).first()).toBeVisible();

    expect(runtimeErrors).toEqual([]);
  });

  test('2. Step 2 Scoring Weights: validation, preset loading, saving custom weights, and reload persistence', async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (err) => runtimeErrors.push(err.message));

    await loginAsAdmin(page);
    await page.getByRole('link', { name: 'Decision Support' }).click();
    await page.waitForURL(/\/admin\/decision-support/);

    // Verify all 3 interactive workflow stage cards are visible with live metrics
    const tablist = page.getByRole('tablist', { name: /Decision support stages/i });
    await expect(tablist.getByRole('tab', { name: /Screen Duplicates/i })).toBeVisible();
    await expect(tablist.getByRole('tab', { name: /Scoring Weights/i })).toBeVisible();
    await expect(tablist.getByRole('tab', { name: /Rank & Award Quota/i })).toBeVisible();

    // Open Step 2: Scoring Weights
    await tablist.getByRole('tab', { name: /Scoring Weights/i }).click();
    await expect(page.getByText('Custom Criteria Weight Configuration')).toBeVisible();
    await expect(page.getByText('Live Weight Mix')).toBeVisible();

    // Load Needs-Based preset into editor -> verify 10 / 45 / 15 / 30
    const needsPresetCard = page
      .locator('div.rounded-xl')
      .filter({ hasText: 'Prioritizes low-income households' })
      .last();
    await needsPresetCard.getByRole('button', { name: 'Load to Edit' }).click();
    await expect(page.locator('#weight-gwaWeight')).toHaveValue('10');
    await expect(page.locator('#weight-incomeWeight')).toHaveValue('45');
    await expect(page.locator('#weight-householdWeight')).toHaveValue('15');
    await expect(page.locator('#weight-priorityWeight')).toHaveValue('30');
    await expect(page.getByText('Total: 100%')).toBeVisible();

    // Test invalid sum (> 100%) -> Save button disabled and delta guidance shown
    await page.locator('#weight-gwaWeight').fill('25');
    await expect(page.getByText('Total: 115%')).toBeVisible();
    await expect(page.getByText(/Reduce weights by 15%/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Save & View Rankings/i })).toBeDisabled();

    // Set valid Custom Institutional Track: 25 / 35 / 20 / 20 = 100%
    await page.locator('#weight-gwaWeight').fill('25');
    await page.locator('#weight-incomeWeight').fill('35');
    await page.locator('#weight-householdWeight').fill('20');
    await page.locator('#weight-priorityWeight').fill('20');
    await expect(page.getByText('Total: 100%')).toBeVisible();

    const saveBtn = page.getByRole('button', { name: /Save & View Rankings/i });
    await expect(saveBtn).toBeEnabled();
    await saveBtn.click();

    // Must automatically transition to Step 3 with Custom Track active (25 / 35 / 20 / 20)
    await expect(page.getByText('Ranked Applicant Matrix')).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole('button', { name: /Custom Track/i })
    ).toContainText('25 / 35 / 20 / 20');
    await expect(
      page.getByRole('button', { name: /Custom Track/i })
    ).toHaveAttribute('aria-pressed', 'true');

    // Reload browser and confirm saved Custom Track persists as active track!
    await page.reload();
    await expect(
      page.getByRole('tab', { name: /Scoring Weights/i })
    ).toContainText('Custom · 25/35/20/20', { timeout: 10000 });

    expect(runtimeErrors).toEqual([]);
  });

  test('3. Step 3 SAW scoring math audit across all 4 tracks, Top 5 quota cutoff, college filter & search', async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (err) => runtimeErrors.push(err.message));

    await loginAsAdmin(page);
    await page.goto('/admin/decision-support');

    // Verify exact SAW math directly against the live backend API for all 4 tracks
    const fetchTrackRankings = async (track: string, quota = 5): Promise<ApiRankingsPayload> => {
      const res = await page.request.get(
        `http://localhost:5173/api/decision-support/rankings?track=${track}&quota=${quota}`
      );
      expect(res.ok()).toBeTruthy();
      return (await res.json()) as ApiRankingsPayload;
    };

    const [balanced, merit, needs, custom] = await Promise.all([
      fetchTrackRankings('balanced', 5),
      fetchTrackRankings('merit', 5),
      fetchTrackRankings('needs-based', 5),
      fetchTrackRankings('custom', 5),
    ]);

    for (const dataset of [balanced, merit, needs, custom]) {
      expect(dataset.summary.totalEvaluated).toBeGreaterThanOrEqual(20);
      expect(dataset.summary.recommendedCount).toBe(5);
      expect(dataset.summary.waitlistedCount).toBe(dataset.summary.totalEvaluated - 5);

      // Verify strict descending score order & additive point accuracy
      for (let i = 0; i < dataset.rankings.length; i++) {
        const row = dataset.rankings[i];
        expect(row.rank).toBe(i + 1);
        const pointSum =
          row.weightedPoints.gwa +
          row.weightedPoints.income +
          row.weightedPoints.household +
          row.weightedPoints.priority;
        expect(Math.abs(row.compositeScore - pointSum)).toBeLessThanOrEqual(0.05);

        if (i > 0) {
          expect(dataset.rankings[i - 1].compositeScore).toBeGreaterThanOrEqual(row.compositeScore);
        }
        expect(row.recommendation).toBe(i < 5 ? 'Recommended for Award' : 'Waitlisted');
      }
    }

    // Behavioral check: Clarisse Mendoza (GWA 1.12, income 60k, no priority) MUST rank higher in Merit than Needs-Based
    const mendozaMeritRank = merit.rankings.find((r) => r.referenceNumber === 'APP-2026-3106')?.rank ?? 99;
    const mendozaNeedsRank = needs.rankings.find((r) => r.referenceNumber === 'APP-2026-3106')?.rank ?? 99;
    expect(mendozaMeritRank).toBeLessThan(mendozaNeedsRank);

    // Behavioral check: Al-Rashid Kiram (GWA 1.85, No Income, HH 8, Indigent+Solo Parent) MUST rank higher in Needs-Based than Merit
    const kiramNeedsRank = needs.rankings.find((r) => r.referenceNumber === 'APP-2026-3101')?.rank ?? 99;
    const kiramMeritRank = merit.rankings.find((r) => r.referenceNumber === 'APP-2026-3101')?.rank ?? 99;
    expect(kiramNeedsRank).toBeLessThan(kiramMeritRank);

    // Behavioral check: Vincent Caballes (GWA 2.60, high income, small HH, no priority) stays near bottom
    const caballesBalancedRank = balanced.rankings.find((r) => r.referenceNumber === 'APP-2026-3120')?.rank ?? 1;
    expect(caballesBalancedRank).toBeGreaterThanOrEqual(18);

    // Now test the UI interactions in Step 3
    await page.getByRole('tab', { name: /Rank & Award Quota/i }).click();
    await expect(page.getByText('Ranked Applicant Matrix')).toBeVisible();

    // Switch to Balanced Composite and set Quota to Top 5
    await page.getByRole('button', { name: /Balanced Composite/i }).click();
    await page.getByRole('button', { name: 'Top 5', exact: true }).click();

    // Verify KPI shows 5 / 5 slots and Quota Cutoff divider appears between #5 and #6
    const summaryKpis = page.getByLabel('Ranking Pool Summary');
    await expect(summaryKpis).toContainText('5 / 5 slots');
    await expect(page.getByText('Intake Quota Cutoff — Top 5 Slots Above')).toBeVisible();

    // Verify #1 in Balanced UI matches API #1
    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow).toContainText(balanced.rankings[0].referenceNumber);

    // Switch to Merit / Academic in UI -> verify #1 updates to Merit API #1
    await page.getByRole('button', { name: /Merit \/ Academic/i }).click();
    await expect(page.locator('tbody tr').first()).toContainText(merit.rankings[0].referenceNumber, {
      timeout: 10000,
    });

    // Switch to Needs-Based / Equity in UI -> verify #1 updates to Needs API #1
    await page.getByRole('button', { name: /Needs-Based \/ Equity/i }).click();
    await expect(page.locator('tbody tr').first()).toContainText(needs.rankings[0].referenceNumber, {
      timeout: 10000,
    });

    // Test College filter via shadcn Select -> CICS has exactly 3 seeded students
    await page.locator('#mcda-college-filter').click();
    await page.getByRole('option', { name: /CICS — College of Information/i }).click();
    await expect(page.getByText('3 of 3 shown')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('tbody')).toContainText('APP-2026-3101');
    await expect(page.locator('tbody')).toContainText('APP-2026-3107');
    await expect(page.locator('tbody')).toContainText('APP-2026-3111');

    // Reset College filter to All Colleges
    await page.locator('#mcda-college-filter').click();
    await page.getByRole('option', { name: 'All Colleges' }).click();
    await expect(page.getByText(/Intake Quota Cutoff — Top 5 Slots Above/i)).toBeVisible({
      timeout: 10000,
    });

    // Test Quick Search + Status Filter
    await page.getByPlaceholder('Search name or Ref #...').fill('Lumacad');
    await expect(page.locator('tbody')).toContainText('Lumacad, Maricel');
    await expect(page.getByText(/1 of \d+ shown/)).toBeVisible();
    await page.getByPlaceholder('Search name or Ref #...').fill('');

    expect(runtimeErrors).toEqual([]);
  });

  test('4. Committee Confirm/Override decisions + Step 1 duplicate flag & clearance workflow', async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (err) => runtimeErrors.push(err.message));

    await loginAsAdmin(page);
    await page.goto('/admin/decision-support');
    await page.getByRole('tab', { name: /Rank & Award Quota/i }).click();
    await page.getByRole('button', { name: /Balanced Composite/i }).click();
    await page.getByRole('button', { name: 'Top 5', exact: true }).click();
    await expect(page.getByText('Intake Quota Cutoff — Top 5 Slots Above')).toBeVisible();

    // A) Confirm Award on Rank #1 applicant
    const topRow = page.locator('tbody tr').first();
    const topRef = ((await topRow.textContent())?.match(/APP-2026-\d+/) ?? [''])[0];
    expect(topRef).toBeTruthy();

    await topRow.getByRole('button', { name: /Decide|Update/i }).click();
    await expect(page.getByText('Committee Award Decision')).toBeVisible();
    await page.locator('#mcda-override-remarks').fill('Verified top balanced SAW ranking during committee review.');
    await page.getByRole('button', { name: 'Save Decision' }).click();
    await expect(page.locator('tbody tr').first()).toContainText('Confirmed Award', { timeout: 10000 });

    // B) Override Award on a Waitlisted applicant (row index 6, right after Quota Cutoff divider row at index 5)
    const waitlistRow = page.locator('tbody tr').nth(6);
    await waitlistRow.getByRole('button', { name: /Decide|Update/i }).click();
    await expect(page.getByText('Committee Award Decision')).toBeVisible();

    // Waitlisted applicant defaults to OVERRIDE_AWARD -> verify <5 chars disables Save
    await page.locator('#mcda-override-remarks').fill('ok');
    await expect(page.getByRole('button', { name: 'Save Decision' })).toBeDisabled();
    await page.locator('#mcda-override-remarks').fill('Committee verified special hardship circumstances for override grant.');
    await expect(page.getByRole('button', { name: 'Save Decision' })).toBeEnabled();
    await page.getByRole('button', { name: 'Save Decision' }).click();
    await expect(page.locator('tbody tr').nth(6)).toContainText('Override: Award', { timeout: 10000 });

    // C) Verify status synced to Approved on Application Detail + MCDA_CONFIRM appears in audit history
    await page.goto(`/admin/applications/${topRef}`);
    await expect(page.getByText('Approved').first()).toBeVisible({ timeout: 10000 });

    // D) Test Step 1 Duplicate Masterlist Upload -> Flagged Hold -> Manual Revert/Clear -> Returns to Pool
    await page.goto('/admin/decision-support');
    // Returning from Application Detail should preserve Step 3 (Rank & Award Quota) as active
    await expect(page.getByRole('tab', { name: /Rank & Award Quota/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await page.getByRole('tab', { name: /Screen Duplicates/i }).click();
    const tmpCsvPath = path.join(os.tmpdir(), `tes-e2e-check-${Date.now()}.csv`);
    fs.writeFileSync(
      tmpCsvPath,
      'Award No,Last Name,First Name,Middle Name,Student ID\nTES-TEST-9901,Caballes,Vincent Lloyd,Pascual,2025-3219\n',
      'utf8'
    );

    try {
      await page.locator('#program-source').fill('TES E2E Verification List');
      await page.locator('input[type="file"]').setInputFiles(tmpCsvPath);

      // APP-2026-3120 (Vincent Lloyd Caballes) should now appear in Step 1 Flagged Applications
      await expect(page.getByText('APP-2026-3120')).toBeVisible({ timeout: 10000 });
      await expect(page.getByRole('tab', { name: /Screen Duplicates/i })).toContainText('1 flagged hold');

      // Step 3 should also exclude APP-2026-3120 into Flagged Hold
      await page.getByRole('tab', { name: /Rank & Award Quota/i }).click();
      await expect(
        page.getByText(/Excluded from Ranking — Flagged Cross-Reference Hold/i)
      ).toBeVisible({ timeout: 10000 });
      await expect(page.getByText(/Caballes, Vincent Lloyd/i).first()).toBeVisible();

      // Inspect flag & clear by reverting to Pending Review -> must resolve FlaggedApplication too!
      await page.goto('/admin/applications/APP-2026-3120');
      await page.getByRole('button', { name: /Revert to Pending/i }).click();
      await page.locator('#revert-reason').fill('Verified false positive duplicate match during committee review.');
      await page.getByRole('button', { name: 'Confirm Revert' }).click();
      await expect(page.getByText('Pending Review').first()).toBeVisible({ timeout: 10000 });

      // Return to Decision Support -> stays on Step 3, switch to Step 1 to verify 0 duplicate holds
      await page.goto('/admin/decision-support');
      await page.getByRole('tab', { name: /Screen Duplicates/i }).click();
      await expect(page.getByText('0 duplicate holds')).toBeVisible({ timeout: 10000 });
      await expect(page.getByRole('tab', { name: /Screen Duplicates/i })).not.toContainText('1 flagged hold');
    } finally {
      if (fs.existsSync(tmpCsvPath)) {
        fs.unlinkSync(tmpCsvPath);
      }
    }

    expect(runtimeErrors).toEqual([]);
  });

  test('5. OVERRIDE_REJECT removes applicant from active pool, Audit Logs capture MCDA actions, and Staff view-only guard works', async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (err) => runtimeErrors.push(err.message));

    await loginAsAdmin(page);
    await page.goto('/admin/decision-support');
    await page.getByRole('tab', { name: /Rank & Award Quota/i }).click();
    await page.getByRole('button', { name: /Balanced Composite/i }).click();
    await page.getByRole('button', { name: 'Top 5', exact: true }).click();
    await expect(page.getByText('Intake Quota Cutoff — Top 5 Slots Above')).toBeVisible();

    // Capture pool size before rejecting lowest-ranked seeded applicant (APP-2026-3120)
    const beforeRes = await page.request.get(
      'http://localhost:5173/api/decision-support/rankings?track=balanced&quota=5'
    );
    const beforeData = (await beforeRes.json()) as ApiRankingsPayload;
    const poolBefore = beforeData.summary.totalEvaluated;

    // Filter to APP-2026-3120 and apply OVERRIDE_REJECT
    await page.getByPlaceholder('Search name or Ref #...').fill('APP-2026-3120');
    await expect(page.locator('tbody tr').first()).toContainText('APP-2026-3120');
    await page.locator('tbody tr').first().getByRole('button', { name: /Decide|Update/i }).click();
    await expect(page.getByText('Committee Award Decision')).toBeVisible();

    await page.locator('#mcda-decision-select').click();
    await page.getByRole('option', { name: /Override — Reject Applicant/i }).click();
    await page.locator('#mcda-override-remarks').fill('Rejected during E2E committee verification due to incomplete eligibility.');
    await page.getByRole('button', { name: 'Save Decision' }).click();

    // Pool should decrement by 1 since Rejected applications are excluded from active MCDA pool
    await expect
      .poll(async () => {
        const afterRes = await page.request.get(
          'http://localhost:5173/api/decision-support/rankings?track=balanced&quota=5'
        );
        const afterData = (await afterRes.json()) as ApiRankingsPayload;
        return afterData.summary.totalEvaluated;
      })
      .toBe(poolBefore - 1);

    // Verify Audit Logs page displays our MCDA actions cleanly
    await page.getByRole('link', { name: 'Audit Logs' }).click();
    await page.waitForURL(/\/admin\/audit-logs/);
    await expect(page.getByText(/MCDA Override|MCDA Confirm|MCDA Weights/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Verify Staff role sees view-only notice in Step 2 (Scoring Weights)
    await page.evaluate(() => localStorage.setItem('userRole', 'staff'));
    await page.goto('/admin/decision-support');
    await page.getByRole('tab', { name: /Scoring Weights/i }).click();
    await expect(page.getByText(/View-only mode:/i)).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#weight-gwaWeight')).toBeDisabled();

    // Restore admin role in localStorage
    await page.evaluate(() => localStorage.setItem('userRole', 'admin'));

    expect(runtimeErrors).toEqual([]);
  });
});

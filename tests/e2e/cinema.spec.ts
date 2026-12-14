import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';

const require = createRequire(import.meta.url);

test.describe('Money Flow Cinema public replay', () => {
  test('opens the documented synthetic rehearsal and shows verified fixture totals', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /how many buyers actually got their money back/i })).toBeVisible();

    await page.getByTestId('open-demo').click();
    await expect(page).toHaveURL(/\/reports\/report-synthetic-24h-r1/);
    await expect(page.getByTestId('synthetic-banner')).toContainText('Synthetic rehearsal');
    await expect(page.getByTestId('final-recovered-count')).toHaveText('22');
    await expect(page.getByTestId('final-unknown-count')).toHaveText('10');
    await expect(page.getByText(/CoinGecko attribution/i).first()).toBeVisible();
  });

  test('scrubs the shared timeline and keeps grid, table, and totals aligned', async ({ page }) => {
    await page.goto('/reports/report-synthetic-24h-r1');
    await expect(page.getByTestId('wallet-grid')).toBeVisible();
    await expect(page.getByTestId('wallet-marker-W001')).toHaveAttribute('data-state', 'pending');

    await page.getByTestId('time-scrubber').fill('3700');
    await expect(page.getByTestId('current-entered-count')).not.toHaveText('0');
    await expect(page.getByTestId('state-total-check')).toContainText('Totals agree');

    const entered = Number(await page.getByTestId('current-entered-count').textContent());
    const totalStates = Number(await page.getByTestId('current-state-total').textContent());
    expect(totalStates).toBe(entered);
  });

  test('selects W051 and explains cost recovery with cumulative evidence', async ({ page }) => {
    await page.goto('/reports/report-synthetic-24h-r1');
    await page.getByTestId('time-scrubber').fill('86400');
    await page.getByTestId('wallet-marker-W051').click();

    await expect(page.getByTestId('wallet-evidence')).toContainText('W051');
    await expect(page.getByTestId('wallet-evidence')).toContainText('Sales have returned');
    await expect(page.getByTestId('wallet-evidence')).toContainText('1.10');
    await expect(page.getByTestId('wallet-evidence')).toContainText('20 units remain');
    await expect(page.getByTestId('wallet-events-table')).toBeVisible();
  });

  test('supports keyboard playback controls and checkpoint navigation', async ({ page }) => {
    await page.goto('/reports/report-synthetic-24h-r1');
    const playButton = page.getByTestId('play-pause');
    await playButton.focus();
    await page.keyboard.press('Enter');
    await expect(playButton).toContainText(/pause/i);
    await page.keyboard.press('Enter');
    await expect(playButton).toContainText(/play/i);

    await page.getByTestId('jump-high').click();
    await expect(page.getByTestId('current-time-label')).toContainText('1:00:00');
    await page.getByTestId('jump-24h').click();
    await expect(page.getByTestId('current-time-label')).toContainText('24:00:00');
  });

  test('publishes a share card with denominator, limitations, method, and correction history', async ({ page }) => {
    await page.goto('/reports/report-synthetic-7d-r1/share');
    await expect(page.getByTestId('share-headline')).toContainText('32 of 100 observed wallets recovered their outlay within 7 days');
    await expect(page.getByTestId('share-headline')).toContainText('10 outcomes remain unresolved');
    await expect(page.getByTestId('method-version')).toContainText('whogotout-core/1');
    await expect(page.getByTestId('correction-history')).toContainText('No corrections');
    await expect(page.getByText(/never imply that a wallet is a unique person/i)).toBeVisible();
  });

  test('keeps the replay within the mobile viewport without horizontal page scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto('/reports/report-synthetic-24h-r1');
    await expect(page.getByTestId('wallet-grid')).toBeVisible();

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.viewportWidth);
  });

  test('passes automated WCAG 2 A and AA checks on the public journeys', async ({ browser }) => {
    const context = await browser.newContext({ bypassCSP: true });
    const page = await context.newPage();

    for (const path of ['/', '/reports/report-synthetic-24h-r1', '/reports/report-synthetic-7d-r1/share']) {
      await page.goto(`http://127.0.0.1:8787${path}`);
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const results = await page.evaluate(async () => {
        const axe = (window as unknown as {
          axe: {
            run: (root: Document, options: unknown) => Promise<{ violations: Array<{ id: string }> }>;
          };
        }).axe;
        return axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
      });
      expect(results.violations, `${path} should have no automated WCAG violations`).toEqual([]);
    }

    await context.close();
  });
});

import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';

const require = createRequire(import.meta.url);

const REPORT = '/reports/report-synthetic-24h-r1';
const QUESTIONS = [
  'How many of the first 100 buyers got their money back by 24 hours?',
  'Show me who is still stuck',
  'Open wallet W014',
  'Did early buyers do better than late ones?'
];
const VIEWPORTS = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'desktop', width: 1280, height: 800 }
];

async function expectNoSidewaysScroll(page: Page, where: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth
  }));
  expect(metrics.scrollWidth, where).toBeLessThanOrEqual(metrics.viewportWidth);
}

async function heights(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((nodes) =>
    nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { top: Math.round(box.top), height: box.height };
    })
  );
}

test.describe('Layout contract (answer first, even cards, no sideways scroll)', () => {
  for (const viewport of VIEWPORTS) {
    test(`${viewport.name}: pages and every demo answer stay inside the viewport`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const path of ['/', REPORT, '/reports/report-synthetic-7d-r1/share']) {
        await page.goto(path);
        await expect(page.locator('main')).toBeVisible();
        await expectNoSidewaysScroll(page, `${viewport.name} ${path}`);
      }
      await page.goto(REPORT);
      for (const question of QUESTIONS) {
        await page.getByRole('button', { name: question }).click();
        await expect(page.getByTestId('openui-source')).toBeAttached();
        await expectNoSidewaysScroll(page, `${viewport.name} ${question}`);
      }
    });

    test(`${viewport.name}: the verdict is above the fold and stat cards in a row are equal height`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(REPORT);
      const verdict = await page.getByTestId('report-verdict').boundingBox();
      expect(verdict).not.toBeNull();
      expect(verdict!.y + verdict!.height).toBeLessThanOrEqual(viewport.height);
      await expect(page.getByTestId('report-verdict')).toContainText('22 of 100 observed wallets recovered their outlay by 24 hours');

      const cards = await heights(page, '[data-testid="stat-strip"] .stat-card');
      expect(cards).toHaveLength(4);
      const rows = new Map<number, number[]>();
      for (const card of cards) rows.set(card.top, [...(rows.get(card.top) ?? []), card.height]);
      for (const row of rows.values()) {
        expect(Math.max(...row) - Math.min(...row)).toBeLessThanOrEqual(1);
      }
      // Desktop: one row of four. Phone: two rows of two.
      expect(rows.size).toBe(viewport.width >= 1024 ? 1 : 2);
    });
  }

  test('the synthetic notice sits directly under the verdict hero', async ({ page }) => {
    await page.goto(REPORT);
    await expect(page.getByTestId('synthetic-banner')).toBeVisible();
    const order = await page.evaluate(() => {
      const hero = document.querySelector('.verdict-hero');
      return hero?.nextElementSibling?.getAttribute('data-testid') ?? null;
    });
    expect(order).toBe('synthetic-banner');
  });

  test('an unknown report shows a calm error with Retry, never a blank page', async ({ page }) => {
    await page.goto('/reports/report-does-not-exist');
    await expect(page.getByRole('alert')).toContainText('Replay unavailable');
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start again' })).toBeVisible();
  });

  test('a failed question offers Retry and the retry answers it', async ({ page }) => {
    await page.goto(REPORT);
    await page.route('**/v1/ask', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
    await page.getByRole('button', { name: 'Show me who is still stuck' }).click();
    const alert = page.getByTestId('ask-panel').getByRole('alert');
    await expect(alert).toContainText('could not be answered');
    await page.unroute('**/v1/ask');
    await alert.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByTestId('openui-source')).toBeAttached();
    await expect(page.getByTestId('ask-answer').getByTestId('ask-chip-open_outstanding')).toContainText('32 of 100 wallets');
  });

  test('the empty Ask panel says what it can answer, and the mode badge never says live in replay', async ({ page }) => {
    await page.goto(REPORT);
    await expect(page.getByTestId('ask-empty')).toBeVisible();
    await page.getByRole('button', { name: 'Open wallet W014' }).click();
    await expect(page.getByTestId('openui-source')).toBeAttached();
    await expect(page.getByTestId('ask-empty')).toHaveCount(0);
    await expect(page.locator('.mode-badge')).toHaveText('Replay');
  });

  test('dark theme passes automated WCAG 2 A and AA checks', async ({ browser }) => {
    const context = await browser.newContext({ bypassCSP: true, colorScheme: 'dark' });
    const page = await context.newPage();
    for (const path of ['/', REPORT, '/reports/report-synthetic-7d-r1/share']) {
      await page.goto(`http://127.0.0.1:8787${path}`);
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const results = await page.evaluate(async () => {
        const axe = (window as unknown as {
          axe: { run: (root: Document, options: unknown) => Promise<{ violations: Array<{ id: string }> }> };
        }).axe;
        return axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
      });
      expect(results.violations, `${path} (dark)`).toEqual([]);
    }
    await context.close();
  });
});

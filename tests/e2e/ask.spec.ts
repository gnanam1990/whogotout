import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';

const require = createRequire(import.meta.url);

const REPORT = '/reports/report-synthetic-24h-r1';

async function askSuggestion(page: Page, question: string) {
  await page.getByRole('button', { name: question }).click();
  await expect(page.getByTestId('openui-source')).toBeAttached();
}

test.describe('Ask WhoGotOut (OpenUI, replay mode without a key)', () => {
  test('four demo questions give four different screens, every number from the report', async ({ page }) => {
    await page.goto(REPORT);
    const answer = page.getByTestId('ask-answer');

    await askSuggestion(page, 'How many of the first 100 buyers got their money back by 24 hours?');
    await expect(answer.getByTestId('ask-headline')).toContainText('22 of 100 observed wallets recovered their full cost by 24 hours');
    await expect(answer.getByTestId('ask-headline')).toContainText('10 unresolved');
    await expect(page.getByTestId('ask-mode')).toContainText('no model');
    await expect(page.getByTestId('ask-synthetic')).toBeVisible();

    await askSuggestion(page, 'Show me who is still stuck');
    await expect(answer.getByTestId('ask-chip-open_outstanding')).toContainText('32 of 100 wallets');
    await expect(answer.getByTestId('ask-headline')).toHaveCount(0);

    await askSuggestion(page, 'Open wallet W014');
    await expect(answer.getByTestId('ask-wallet-evidence')).toContainText('W014');
    await expect(answer.getByTestId('ask-wallet-evidence')).toContainText('Closed at cost');

    await askSuggestion(page, 'Did early buyers do better than late ones?');
    await expect(answer.getByTestId('ask-entry-groups')).toContainText('First 30 seconds');
    await expect(answer.getByTestId('ask-entry-groups')).toContainText('Remaining 25 minutes');
  });

  test('answer actions only navigate inside the report', async ({ page }) => {
    const writes: string[] = [];
    page.on('request', (request) => {
      if (request.method() !== 'GET' && !request.url().endsWith('/v1/ask')) writes.push(`${request.method()} ${request.url()}`);
    });
    await page.goto(REPORT);
    await askSuggestion(page, 'Show me who is still stuck');
    await page.getByRole('button', { name: 'Open W059 in the evidence panel' }).click();

    await expect(page).toHaveURL(new RegExp(`${REPORT}$`));
    await expect(page.getByTestId('wallet-evidence')).toContainText('W059');
    await expect(page.getByTestId('current-time-label')).toContainText('24:00:00');
    expect(writes).toEqual([]);
  });

  test('a free-form question still gets a validated, labelled screen', async ({ page }) => {
    await page.goto(REPORT);
    await page.getByTestId('ask-input').fill('show me the price chart');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(page.getByTestId('openui-source')).toBeAttached();
    await expect(page.getByTestId('ask-answer').getByRole('heading', { name: 'The price path after the call' })).toBeVisible();
    await expect(page.getByTestId('ask-answer').getByTestId('ask-headline')).toBeVisible();
  });

  test('answers fit a phone screen and raise no CSP or console errors', async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(REPORT);
    for (const question of ['How many of the first 100 buyers got their money back by 24 hours?', 'Show me who is still stuck', 'Did early buyers do better than late ones?']) {
      await askSuggestion(page, question);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
      }));
      expect(metrics.scrollWidth, question).toBeLessThanOrEqual(metrics.viewportWidth);
    }
    expect(problems).toEqual([]);
  });

  test('an answer passes automated WCAG 2 A and AA checks', async ({ browser }) => {
    const context = await browser.newContext({ bypassCSP: true });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:8787${REPORT}`);
    await askSuggestion(page, 'Show me who is still stuck');
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const results = await page.evaluate(async () => {
      const axe = (window as unknown as {
        axe: { run: (root: Element, options: unknown) => Promise<{ violations: Array<{ id: string }> }> };
      }).axe;
      return axe.run(document.querySelector('[data-testid="ask-panel"]')!, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
    });
    expect(results.violations).toEqual([]);
    await context.close();
  });
});

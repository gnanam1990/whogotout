// Takes the UI review screenshots (docs/ui/<dir>) against a running API that serves the web build.
// Usage: node scripts/ui-shots.mjs docs/ui/after [baseUrl]
// Start the server first: PORT=8787 WHOGOTOUT_STORE=memory WHOGOTOUT_SERVE_STATIC=true node apps/api/dist/index.js
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const outDir = process.argv[2] ?? 'docs/ui/after';
const base = process.argv[3] ?? 'http://127.0.0.1:8787';
const REPORT = '/reports/report-synthetic-24h-r1';
const QUESTIONS = [
  ['q1-recovered', 'How many of the first 100 buyers got their money back by 24 hours?'],
  ['q2-stuck', 'Show me who is still stuck'],
  ['q3-wallet', 'Open wallet W014'],
  ['q4-groups', 'Did early buyers do better than late ones?']
];
const SIZES = [
  ['375', { width: 375, height: 812 }],
  ['1280', { width: 1280, height: 800 }]
];

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();

async function shoot(page, name, size, fullPage = true) {
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(outDir, `${name}-${size}.png`), fullPage });
}

async function askPanel(page, name, size) {
  const panel = page.getByTestId('ask-panel');
  await panel.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await panel.screenshot({ path: join(outDir, `${name}-${size}.png`) });
}

for (const [size, viewport] of SIZES) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', bypassCSP: true });
  const page = await context.newPage();

  await page.goto(`${base}/`);
  await shoot(page, 'home', size);

  await page.goto(`${base}${REPORT}`);
  await page.getByTestId('wallet-grid').waitFor();
  await shoot(page, 'report-fold', size, false);
  await shoot(page, 'report', size);

  await page.goto(`${base}/reports/report-synthetic-7d-r1/share`);
  await page.getByTestId('share-headline').waitFor();
  await shoot(page, 'share', size);

  await page.goto(`${base}${REPORT}`);
  await page.getByTestId('ask-panel').waitFor();
  // Element shots: keep the sticky header from painting over the panel (the context bypasses CSP for this tag only).
  await page.addStyleTag({ content: '.site-header { position: static !important; }' });
  await askPanel(page, 'ask-empty', size);
  for (const [name, question] of QUESTIONS) {
    await page.getByRole('button', { name: question }).click();
    await page.getByTestId('openui-source').waitFor({ state: 'attached' });
    await askPanel(page, `ask-${name}`, size);
  }

  // Fallback: the API cannot be reached, so the browser plays the same code-built answer offline.
  await page.route('**/v1/ask', (route) => route.abort());
  await page.getByTestId('ask-input').fill('show me the price chart');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await page.getByTestId('openui-source').waitFor({ state: 'attached' });
  await askPanel(page, 'ask-fallback-offline', size);

  // Error: the API answers with a server error.
  await page.unroute('**/v1/ask');
  await page.route('**/v1/ask', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
  await page.getByTestId('ask-input').fill('Show me who is still stuck');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await page.getByRole('alert').first().waitFor();
  await askPanel(page, 'ask-error', size);

  await context.close();
}

await browser.close();
console.log(`screenshots written to ${outDir}`);

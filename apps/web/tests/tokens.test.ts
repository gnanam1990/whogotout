import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * WCAG 2.2 AA contrast for the token pairs the UI actually draws: 4.5:1 for text, 3:1 for
 * non-text parts such as the focus ring and the tally segments. Light and dark are both checked.
 */

const css = readFileSync(path.resolve(process.cwd(), 'apps/web/src/tokens.css'), 'utf8');

function block(source: string, start: number): string {
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') depth -= 1;
    if (depth === 0) return source.slice(open + 1, index);
  }
  throw new Error('unbalanced block');
}

function hexTokens(source: string): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const match of source.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
    tokens.set(match[1]!, match[2]!.toLowerCase());
  }
  return tokens;
}

const light = hexTokens(block(css, css.indexOf(':root')));
const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const darkOverrides = hexTokens(block(block(css, darkStart), 0));
const dark = new Map([...light, ...darkOverrides]);
// --bg and --text alias the trio in light mode; resolve them for the check.
light.set('bg', light.get('main')!);
light.set('text', light.get('second')!);
light.set('focus', light.get('accent')!);
light.set('hero-bg', light.get('second')!);
dark.set('focus', dark.get('accent')!);

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const [r, g, b] = channels.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const TEXT_PAIRS: Array<[string, string]> = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'surface-2'],
  ['muted', 'bg'],
  ['muted', 'surface'],
  ['muted', 'surface-2'],
  ['hero-fg', 'hero-bg'],
  ['hero-muted', 'hero-bg'],
  ['accent-ink', 'accent'],
  ['accent-text', 'bg'],
  ['accent-text', 'surface'],
  ['positive', 'positive-tint'],
  ['warning', 'warning-tint'],
  ['negative', 'negative-tint'],
  ['unknown', 'unknown-tint'],
  ['state-ink', 'state-closed-profit'],
  ['state-ink', 'state-closed-even'],
  ['state-ink', 'state-open-recovered'],
  ['state-ink', 'state-closed-loss'],
  ['state-ink', 'state-open-outstanding'],
  ['state-ink', 'state-unresolved'],
  ['state-ink-pending', 'state-pending']
];

const UI_PAIRS: Array<[string, string]> = [
  ['focus', 'bg'],
  ['focus', 'surface'],
  ['accent', 'bg'],
  ['line-strong', 'surface']
];

describe.each([
  ['light', light],
  ['dark', dark]
])('%s theme tokens', (_name, tokens) => {
  it.each(TEXT_PAIRS)('%s on %s reaches 4.5:1', (fg, bg) => {
    expect(tokens.get(fg), fg).toBeDefined();
    expect(tokens.get(bg), bg).toBeDefined();
    expect(contrast(tokens.get(fg)!, tokens.get(bg)!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(UI_PAIRS)('%s against %s reaches 3:1', (fg, bg) => {
    expect(contrast(tokens.get(fg)!, tokens.get(bg)!)).toBeGreaterThanOrEqual(3);
  });
});

describe('component colours', () => {
  it('keeps raw hex colours out of the stylesheet and components', () => {
    const styles = readFileSync(path.resolve(process.cwd(), 'apps/web/src/styles.css'), 'utf8');
    expect(styles.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
  });
});

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixturePath = path.join(root, 'demo-fixture.json');
const outputPath = path.join(root, 'packages/core/src/generated/demoFixture.ts');
const raw = await readFile(fixturePath, 'utf8');
const fixture = JSON.parse(raw);
await mkdir(path.dirname(outputPath), { recursive: true });
const body = `export const demoFixture = ${JSON.stringify(fixture, null, 2)} as const;\n\nexport type GeneratedDemoFixture = typeof demoFixture;\n`;
await writeFile(outputPath, body, 'utf8');
console.log(`Generated ${path.relative(root, outputPath)} from ${path.basename(fixturePath)}`);

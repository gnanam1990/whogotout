// Records the API's replay-mode answers to the demo questions, so the static GitHub Pages build
// (which has no server) can play the same stream back. Run: npm run record:ask
// It starts the built API in memory on a free local port, in replay mode, with no model key.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASK_DEMO_QUESTIONS, createApiServer, MemoryStore, parseSse } from '../apps/api/dist/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'apps/web/src/ask/recorded.json');
const reportIds = ['report-synthetic-24h-r1', 'report-synthetic-7d-r1'];

const server = createApiServer({
  store: new MemoryStore(),
  config: { port: 0, publicWebOrigin: 'http://localhost:5173', serveStatic: false, environment: 'record', askMode: 'replay', askDelayMs: 0 }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const recordings = [];
try {
  for (const reportId of reportIds) {
    for (const question of ASK_DEMO_QUESTIONS) {
      const response = await fetch(`${base}/v1/ask`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reportId, question })
      });
      if (!response.ok) throw new Error(`ask failed for ${reportId}: ${response.status}`);
      recordings.push({ reportId, question, events: parseSse(await response.text()) });
    }
  }
} finally {
  server.close();
}

mkdirSync(path.dirname(target), { recursive: true });
writeFileSync(target, `${JSON.stringify(recordings, null, 2)}\n`);
console.log(`Recorded ${recordings.length} replay streams to ${path.relative(root, target)}`);

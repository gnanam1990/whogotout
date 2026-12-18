import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@whogotout\/core\/ask$/, replacement: path.resolve(root, 'packages/core/src/ask/index.ts') },
      { find: /^@whogotout\/core$/, replacement: path.resolve(root, 'packages/core/src/index.ts') }
    ]
  },
  test: {
    include: ['packages/core/tests/**/*.test.ts', 'apps/api/tests/**/*.test.ts', 'apps/web/tests/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      thresholds: {
        statements: 80,
        branches: 75,
        functions: 80,
        lines: 80
      }
    }
  }
});

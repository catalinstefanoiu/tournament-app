// Security-rule tests: they need the Firestore emulator (Java), so they run apart from the unit
// tests, with `npm run test:rules`.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['rules-tests/**/*.ts'],
    testTimeout: 20_000,
    fileParallelism: false,
  },
});

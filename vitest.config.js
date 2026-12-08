import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Smoke tests (tests/smoke/*.spec.js) run in Playwright, not here.
    include: ['src/**/*.test.js', 'tests/**/*.test.js'],
    environment: 'node',
    // Geometry and motion tests step whole runs frame by frame; on a loaded machine (parallel gate runs,
    // the CI runner) single ones took a little over the default 5 s while their assertions held.
    // A real hang still fails, only later.
    testTimeout: 30_000,
  },
});

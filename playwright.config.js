import { defineConfig, devices } from '@playwright/test';

// Locally a preinstalled Chromium can be used (PW_CHROMIUM_PATH);
// in CI Playwright installs the matching browsers itself.
const chromiumPath = process.env.PW_CHROMIUM_PATH;
const browsers = (process.env.SMOKE_BROWSERS || 'chromium').split(',');
// Parallel checkouts (git worktrees) can run their smoke tests side by side on their own port.
const port = Number(process.env.SMOKE_PORT) || 4173;
const baseURL = `http://localhost:${port}/`;
const GPU_ARGS = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];

const projects = [
  {
    name: 'chromium',
    use: {
      ...devices['Desktop Chrome'],
      launchOptions: {
        executablePath: chromiumPath || undefined,
        args: GPU_ARGS,
      },
    },
  },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  {
    name: 'msedge',
    use: {
      ...devices['Desktop Edge'],
      channel: 'msedge',
      launchOptions: { args: GPU_ARGS },
    },
  },
].filter((p) => browsers.includes(p.name));

export default defineConfig({
  testDir: 'tests/smoke',
  timeout: 60_000,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npx vite preview --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects,
});

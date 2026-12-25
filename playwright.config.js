import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;
const PORT = 4173;
// The page is served from a folder, as it is on GitHub Pages.
const BASE = '/wander-pets/';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: true,
  workers: '50%', // without a graphics card every dog keeps a core busy
  expect: { timeout: isCI ? 20_000 : 5_000 }, // GitHub's computers are small
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list'], ['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}${BASE}`,
    trace: 'retain-on-failure',
    launchOptions: {
      // CHROMIUM=/path/to/chrome uses a browser that is already there
      executablePath: process.env.CHROMIUM,
      // the live dog also has to work without a graphics card
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  projects: [
    { name: 'web', testMatch: 'web.spec.js', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'phone', testMatch: 'web.spec.js', use: devices['Pixel 7'] },
    { name: 'chrome-extension', testMatch: 'chrome-extension*.spec.js' },
    { name: 'vscode-extension', testMatch: 'vscode-*.spec.js' },
  ],
  webServer: {
    command: `npm run build -w @wander-pets/web && npm run preview -w @wander-pets/web -- --port ${PORT} --strictPort`,
    env: { BASE },
    url: `http://localhost:${PORT}${BASE}`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});

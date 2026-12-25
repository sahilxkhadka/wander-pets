import { join } from 'node:path';
import { test as base, chromium, expect } from '@playwright/test';
import { pretendStrong } from './dog.js';

const dist = join(import.meta.dirname, '../../extensions/chrome/dist');

/** Tests that run in Chrome with the extension in it, as it is right after installing. Build it first. */
export const test = base.extend({
  context: async ({ launchOptions }, use) => {
    const context = await chromium.launchPersistentContext('', {
      ...launchOptions,
      channel: launchOptions.executablePath ? undefined : 'chromium', // the small headless one takes no extensions
      viewport: { width: 380, height: 820 },
      args: [
        ...launchOptions.args,
        `--disable-extensions-except=${dist}`,
        `--load-extension=${dist}`,
      ],
    });
    await use(context);
    await context.close();
  },

  /** The background worker. */
  worker: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    // it saves the first state when the extension is installed
    await expect
      .poll(() => worker.evaluate(async () => (await chrome.storage.local.get('state')).state?.v))
      .toBe(1);
    await use(worker);
  },

  /** What is saved: read it, or change it before a page is opened. */
  saved: async ({ worker }, use) => {
    const read = () => worker.evaluate(async () => (await chrome.storage.local.get('state')).state);
    const change = (parts) =>
      worker.evaluate(async (more) => {
        const { state } = await chrome.storage.local.get('state');
        const settings = { ...state.settings, ...more.settings };
        await chrome.storage.local.set({ state: { ...state, ...more, settings } });
      }, parts);
    await use({ read, change });
  },

  /** Opens a page of the extension, in front of all others. */
  open: async ({ context, worker }, use) => {
    const errors = [];
    const id = new URL(worker.url()).host;
    await use(async (file = 'panel.html', test = { quiet: true }) => {
      const page = await context.newPage();
      page.on('pageerror', (error) => errors.push(error.stack));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await pretendStrong(page);
      await page.addInitScript((value) => {
        window.wanderPetsTest = value;
      }, test);
      await page.goto(`chrome-extension://${id}/${file}`);
      await page.bringToFront();
      return page;
    });
    expect(errors).toEqual([]);
  },
});

export { expect };

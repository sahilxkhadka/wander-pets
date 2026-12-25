// What a dog costs a computer: npm run measure -- film
//
// Opens the panel of the Chrome extension in a window of its own and adds up all processes of the browser, in percent of one
// processor core. Only on Linux, and only on a computer that does nothing else. Without a screen put this in front:
//   xvfb-run -a -s "-screen 0 1280x900x24"
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const [look = 'film'] = process.argv.slice(2);
const extension = join(import.meta.dirname, '../extensions/chrome/dist');
if (!existsSync(extension)) throw Error('Build the extension first: npm run build');

const context = await chromium.launchPersistentContext('', {
  headless: false,
  viewport: null,
  executablePath: process.env.CHROMIUM,
  args: [
    '--disable-background-networking',
    `--disable-extensions-except=${extension}`,
    `--load-extension=${extension}`,
    '--window-size=900,860',
  ],
});

// ---- Counting

const read = (file) => {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return ''; // the process has just ended
  }
};

const browser = Number(execFileSync('pgrep', ['-of', `load-extension=${extension}`]));

/** The browser and every process it has started. */
function family() {
  const all = execFileSync('ps', ['-eo', 'pid=,ppid='], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .map((line) => line.trim().split(/\s+/).map(Number));
  const members = new Set([browser]);
  for (let before = 0; before < members.size;) {
    before = members.size;
    for (const [id, parent] of all) if (members.has(parent)) members.add(id);
  }
  return [...members];
}

/** Processor time used so far, in hundredths of a second. */
const timeOf = (id) => {
  const fields = read(`/proc/${id}/stat`).split(') ')[1]?.split(' ');
  return fields ? Number(fields[11]) + Number(fields[12]) : 0;
};

/** Memory in megabytes. What processes share is only counted once. */
const memoryOf = (id) =>
  Number(/^Pss:\s+(\d+)/m.exec(read(`/proc/${id}/smaps_rollup`))?.[1] ?? 0) / 1024;

const sum = (count) => family().reduce((all, id) => all + count(id), 0);

const rows = {};
async function measure(name, seconds) {
  const before = sum(timeOf);
  const start = performance.now();
  await wait(seconds * 1000);
  const percent = (sum(timeOf) - before) / ((performance.now() - start) / 1000);
  rows[name] = { 'percent of one core': +percent.toFixed(1), megabytes: Math.round(sum(memoryOf)) };
}

// ---- The day of a dog

const [worker = await context.waitForEvent('serviceworker')] = context.serviceWorkers();
await wait(2000);
await worker.evaluate(async (kind) => {
  const { state } = await chrome.storage.local.get('state');
  state.settings.kind = kind;
  await chrome.storage.local.set({ state });
}, look);
for (const page of context.pages()) if (page.url().includes('welcome')) await page.close();
await wait(4000);
await measure('panel closed', 6);

const opened = context.waitForEvent('page');
const start = performance.now();
await worker.evaluate(() =>
  chrome.windows.create({ url: 'panel.html', type: 'popup', width: 380, height: 820 }),
);
const page = await opened;
await page.locator('.wander-stage[data-look]').waitFor();
await page.waitForFunction(() => !document.querySelector('.wander-pets > img'));
console.log(`The ${look} dog was there after ${Math.round(performance.now() - start)} ms.`);
await wait(5000);

const somebody = setInterval(() => {
  page.evaluate(() => window.dispatchEvent(new Event('pointermove'))).catch(() => {});
}, 5000);
await measure('somebody there', 16);
clearInterval(somebody);

const trick = (name) => page.getByRole('button', { name, exact: true }).click();
const tricks = (async () => {
  for (const name of ['Spin', 'Jump', 'Wag', 'Run']) {
    await trick(name);
    await wait(4300);
  }
})();
await measure('one trick after the other', 16);
await tricks;

await wait(28_000);
await measure('nobody there', 30);

await page.getByRole('button', { name: 'Start focus' }).click();
await wait(36_000);
await measure('asleep in a focus round', 24);

console.table(rows);
await context.close();

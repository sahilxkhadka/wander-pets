// The panel and what goes on behind it.
import { startFrom } from '../packages/engine/src/dogs/own.js';
import { dogIsHere } from './lib/dog.js';
import { expect, test } from './lib/extension.js';
import { expectNoFlaws } from './lib/flaws.js';

const tab = (page, name) => page.getByRole('tab', { name });
const send = (page, action) => page.evaluate((a) => chrome.runtime.sendMessage(a), action);

/** A panel that has been in use for a week, with the longest names somebody could come up with. */
function wellUsed(now = Date.now()) {
  const days = [50, 75, 0, 125, 25, 100, 50].map((focus, i) => {
    const day = new Date(now - (6 - i) * 86_400_000).toLocaleDateString('sv');
    return [day, { focus, done: focus / 25, tasks: 2, water: 5, stretch: 1, eyes: 1, treats: 2 }];
  });
  const dog = { ...startFrom('rusty'), id: 'own-abcd1', name: 'Sir Barksalot the Third X' };
  const task = (id, text, rest) => ({ id, text, done: false, at: now, ...rest });
  return {
    log: Object.fromEntries(days.filter(([, { focus }]) => focus)),
    own: [{ ...dog, coat: 'gold', ears: 'long', tail: 'low', collar: 'blue', size: -30 }],
    treats: 12,
    tasks: [
      task('a', 'Write the project report'),
      task('b', 'Answer the emails from yesterday and book the room for Friday afternoon'),
      task('c', 'Supercalifragilisticexpialidocious_without_any_break_at_all_in_it'),
      task('d', 'Water the plants', { done: true, doneAt: now, paid: true }),
    ],
  };
}

test('a welcome page opens after installing', async ({ context, worker }) => {
  expect(worker.url()).toContain('background.js');
  await expect
    .poll(() =>
      context
        .pages()
        .map((page) => page.url())
        .join(),
    )
    .toContain('welcome.html');
  const welcome = context.pages().find((page) => page.url().includes('welcome.html'));
  await expectNoFlaws(welcome, 'the welcome page');
});

for (const [width, height, colorScheme] of [
  [320, 640],
  [380, 820],
  [380, 820, 'dark'],
  [420, 560],
  [1280, 800],
]) {
  const when = colorScheme ? ' by night' : '';
  test(`everything fits and can be read at ${width} x ${height}${when}`, async ({
    open,
    saved,
  }) => {
    await saved.change({ ...wellUsed(), settings: { kind: 'pixel' } });
    const page = await open();
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width, height });
    await dogIsHere(page, 'pixel');
    for (const name of ['Focus', 'To do', 'Breaks', 'Dogs', 'Week']) {
      await tab(page, name).click();
      await expectNoFlaws(page, name);
    }
    await page.getByRole('button', { name: 'Settings' }).click();
    await expectNoFlaws(page, 'Settings');

    await tab(page, 'Breaks').click();
    await page.getByRole('button', { name: 'Start: Stretch together' }).click();
    await expectNoFlaws(page, 'a guided break');

    await tab(page, 'Dogs').click();
    await page.getByRole('button', { name: 'Make your own dog' }).click();
    await expectNoFlaws(page, 'the editor');

    await tab(page, 'Focus').click();
    await page.getByRole('button', { name: 'Start focus' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expectNoFlaws(page, 'a focus round');
    await send(page, { do: 'start', phase: 'rest' });
    await expect(page.getByRole('button', { name: 'Skip the break' })).toBeVisible();
    await expectNoFlaws(page, 'a break');
  });
}

test('the panel can be dark while the system is light', async ({ open }) => {
  const page = await open();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Dark', exact: true }).click({ force: true });
  const scheme = (p) => p.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  await expect.poll(() => scheme(page)).toBe('dark');
  await expectNoFlaws(page, 'switched to dark');

  const again = await open();
  await expect.poll(() => scheme(again)).toBe('dark');
});

test('a round goes on when the panel is closed and Chrome has put the worker to sleep', async ({
  context,
  open,
}) => {
  const page = await open();
  await page.getByRole('button', { name: 'Start focus' }).click();
  await expect(page.getByText('Resting while you focus')).toBeVisible();
  expect(await page.evaluate(() => chrome.action.getBadgeText({}))).toBe('25');
  await page.close();

  // four seconds before the end, with nobody there but the alarm
  const other = await open('welcome.html');
  await send(other, { do: 'pause' });
  await other.evaluate(async () => {
    const { state } = await chrome.storage.local.get('state');
    state.timer.left = 4000;
    await chrome.storage.local.set({ state });
  });
  await send(other, { do: 'resume' });
  const chromes = await context.newCDPSession(other);
  await chromes.send('ServiceWorker.enable');
  await chromes.send('ServiceWorker.stopAllWorkers');

  const now = () =>
    other.evaluate(async () => {
      const { state } = await chrome.storage.local.get('state');
      const notes = await chrome.notifications.getAll();
      const badge = await chrome.action.getBadgeText({});
      return { phase: state.timer.phase, treats: state.treats, badge, notes: Object.keys(notes) };
    });
  expect(await now()).toMatchObject({ phase: 'focus', treats: 3 });
  await expect
    .poll(now, { timeout: 20_000 })
    .toEqual({ phase: 'rest', treats: 4, badge: '5', notes: ['rest'] });
});

test('changes that come at once are all kept, and can all be deleted', async ({ open, saved }) => {
  const page = await open();
  await page.evaluate(() =>
    Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        chrome.runtime.sendMessage({ do: 'task.add', text: `Job ${i}` }),
      ),
    ),
  );
  expect((await saved.read()).tasks).toHaveLength(25);
  await tab(page, 'To do').click();
  await expect(page.getByRole('checkbox')).toHaveCount(25);

  await send(page, { do: 'remind', what: 'water', on: true });
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  expect((await saved.read()).tasks).toHaveLength(25);
  await page.getByRole('button', { name: 'Press again to delete everything' }).click();
  await expect.poll(async () => (await saved.read()).tasks).toEqual([]);
  expect(await page.evaluate(() => chrome.alarms.getAll())).toEqual([]);
});

test('a task is what the round is for, and earns a treat', async ({ open, saved }) => {
  const page = await open();
  await tab(page, 'To do').click();
  await page.getByRole('textbox', { name: 'Add something to do' }).fill('Write the report');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Focus on: Write the report' }).click();
  await expect(page.getByRole('combobox', { name: 'Working on' })).toHaveValue(/^t/);
  await tab(page, 'To do').click();
  await page.getByRole('checkbox', { name: 'Done: Write the report' }).click();
  await expect.poll(async () => (await saved.read()).treats).toBe(4);
});

test('the tabs can be used with the keyboard', async ({ open }) => {
  const page = await open();
  await tab(page, 'Focus').focus();
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'To do')).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'To do' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(tab(page, 'Week')).toBeFocused();
});

test('a guided break goes through its steps, and counts', async ({ open, saved }) => {
  await saved.change({ settings: { kind: 'pixel' } });
  const page = await open();
  await page.clock.install();
  await tab(page, 'Breaks').click();
  await page.getByRole('button', { name: 'Start: Stretch together' }).click();
  await expect(page.getByRole('heading', { name: 'Reach forward' })).toBeVisible();
  await page.clock.runFor(12_500);
  await expect(page.getByRole('heading', { name: 'Shake it out' })).toBeVisible();
  await page.clock.runFor(48_000);
  await expect(tab(page, 'Breaks')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('1 minute, once today')).toBeVisible();
});

test('every sound can be heard, and none is too loud', async ({ open }) => {
  const page = await open();
  await page.evaluate(() => {
    // listen in on whatever goes to the loudspeakers
    const { connect } = AudioNode.prototype;
    AudioNode.prototype.connect = function (target, ...rest) {
      if (target instanceof AudioDestinationNode && !(this instanceof AnalyserNode)) {
        window.ear = new AnalyserNode(this.context, { fftSize: 32768 });
        connect.call(this, window.ear);
      }
      return connect.call(this, target, ...rest);
    };
  });
  await tab(page, 'Breaks').click();
  const sounds = page.getByRole('group', { name: 'Background sound' }).getByRole('button');
  const names = await sounds.allTextContents();
  expect(names.length).toBeGreaterThan(3);
  for (const name of names) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.waitForTimeout(2500);
    const { loudest, average } = await page.evaluate(() => {
      const wave = new Float32Array(window.ear.fftSize);
      window.ear.getFloatTimeDomainData(wave);
      return {
        loudest: Math.max(...wave.map(Math.abs)),
        average: Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length),
      };
    });
    expect(average, name).toBeGreaterThan(0.001);
    expect(loudest, name).toBeLessThan(1);
  }
});

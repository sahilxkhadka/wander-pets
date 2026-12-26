// The dogs in the panel. The stage with the dog can be reached as document.querySelector('.wander-stage').stage in a test.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startFrom, toCode } from '../packages/engine/src/dogs/own.js';
import { reelKey } from '../packages/engine/src/shelf.js';
import { LIVE, dogIsHere } from './lib/dog.js';
import { expect, test } from './lib/extension.js';

const tab = (page, name) => page.getByRole('tab', { name });
const pepper = { ...startFrom('tiger'), id: 'own-pepper', name: 'Pepper', coat: 'gold', size: -40 };

/** Ask for tricks one after the other, and write down where the camera looks in each clip. */
const watchCamera = (page, tricks) =>
  page.evaluate(async (list) => {
    const { stage } = document.querySelector('.wander-stage');
    const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const seen = {};
    let isOn = true;
    const look = () => {
      const { clip, set = stage.view } = stage.view;
      const { up, pan } = (seen[clip] ??= { up: [], pan: [] });
      up.push(set.up);
      pan.push(set.pan);
      if (isOn) requestAnimationFrame(look);
    };
    look();
    for (const trick of list) {
      stage.play(trick);
      while (stage.view.clip !== trick) await nap(30);
      while (stage.view.clip === trick) await nap(30);
      await nap(150);
    }
    isOn = false;
    const range = (values) => Math.max(...values) - Math.min(...values);
    return Object.fromEntries(
      Object.entries(seen).map(([clip, { up, pan }]) => [
        clip,
        { up: Math.max(...up), pan: range(pan) },
      ]),
    );
  }, tricks);

for (const [look, kind] of [
  ['film', 'Filmed'],
  ['pixel', 'Pixel art'],
]) {
  test(`${kind}: the camera looks up at a jump, and keeps still for the next tricks`, async ({
    open,
    saved,
  }) => {
    await saved.change({ settings: { kind: look } });
    const page = await open();
    await dogIsHere(page, look);
    const seen = await watchCamera(page, ['jump', 'spin', 'five', 'walk', 'wag']);
    expect(seen.jump.up).toBeGreaterThan(0.05);
    for (const clip of ['spin', 'five', 'wag']) {
      expect(seen[clip].up, clip).toBeLessThan(0.03); // what is left of the jump
      expect(seen[clip].pan, clip).toBeLessThan(0.08);
    }
    expect(seen.walk.pan).toBeGreaterThan(0.1);
  });
}

test('the dog can be shown in every look', async ({ open }) => {
  test.slow();
  const page = await open('panel.html', { quiet: true, hair: 12_000, patient: true });
  await page.setViewportSize({ width: 320, height: 560 });
  await tab(page, 'Dogs').click();
  for (const [title, look] of [
    ['Pixel art', 'pixel'],
    ['Drawn', 'drawn'],
    ['Live 3D', 'live'],
    ['Filmed', 'film'],
  ]) {
    await page.getByRole('radio', { name: title }).click({ force: true });
    await dogIsHere(page, look, look === 'live' ? LIVE : undefined);
  }
});

test('a dog can be made, changed, and brought back from its code', async ({
  open,
  saved,
  worker,
}) => {
  const page = await open();
  await tab(page, 'Dogs').click();
  await page.getByRole('button', { name: 'Make your own dog' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Salt');
  await page.getByRole('radio', { name: 'Grey', exact: true }).check({ force: true });
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Salt' })).toBeVisible();
  await expect(page.getByText(/^Painting Salt: \d+%$/)).toBeVisible();
  await dogIsHere(page, 'still');
  const [salt] = (await saved.read()).own;
  expect(salt).toMatchObject({ name: 'Salt', base: 'shadow', coat: 'grey' });

  // its portrait is taken, for the list and for notifications
  const faces = () => worker.evaluate(async () => (await chrome.storage.local.get('faces')).faces);
  await expect.poll(async () => (await faces())?.[salt.id]).toMatch(/^data:image\//);
  const notify = (iconUrl) =>
    chrome.notifications.create({ type: 'basic', title: 'Salt', message: 'Hello', iconUrl });
  expect(await worker.evaluate(notify, (await faces())[salt.id])).toBeTruthy();

  await page.getByRole('button', { name: 'Change Salt' }).click();
  await page.getByRole('button', { name: 'Remove this dog' }).click();
  await page.getByRole('button', { name: 'Press again to remove for good' }).click();
  await expect(page.getByRole('heading', { name: 'Shadow' })).toBeVisible();

  await page.getByRole('button', { name: 'Add from a code' }).click();
  await page.getByRole('textbox', { name: 'Dog code' }).fill(toCode(salt));
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Salt' })).toBeVisible();
  await expect.poll(async () => (await saved.read()).own).toMatchObject([{ coat: 'grey' }]);
});

test('a home-made dog is painted to the end, and knows every trick from then on', async ({
  open,
  saved,
}) => {
  test.slow();
  const LAST = 'sit-stand';
  await saved.change({ own: [pepper], dog: pepper.id, settings: { paint: false } });

  // Painting all of it takes minutes. So all clips but one are put on the shelf beforehand, taken from Tiger, and only the
  // last one is really painted.
  const list = (look) =>
    JSON.parse(readFileSync(join(import.meta.dirname, `../packages/assets/${look}/tiger.json`)));
  const [{ clips: film, ...about }, { clips: pixel, ...colours }] = ['film', 'pixel'].map(list);
  const without = ({ [LAST]: _, ...clips }) => clips;
  const reel = {
    ...{ ...about, ...colours, key: reelKey(pepper), used: Date.now() },
    ...{ film: without(film), pixel: without(pixel) },
  };
  const first = await open();
  await dogIsHere(first, 'still');
  await first.evaluate(async (row) => {
    const blob = async (path) => (await fetch(path)).blob();
    const clips = await Promise.all(
      Object.keys(row.film).map(async (name) => ({
        reel: row.key,
        name,
        film: await blob(`film/tiger/${name}.webm`),
        pixel: await blob(`pixel/tiger/${name}.bin`),
      })),
    );
    const db = await new Promise((ok, no) => {
      const request = indexedDB.open('wander-pets');
      request.onsuccess = () => ok(request.result);
      request.onerror = no;
    });
    const shelf = db.transaction(['reels', 'clips'], 'readwrite');
    shelf.objectStore('reels').put(row);
    for (const clip of clips) shelf.objectStore('clips').put(clip);
    await new Promise((ok, no) => {
      shelf.oncomplete = ok;
      shelf.onerror = no;
    });
    db.close();
  }, reel);
  await first.close();

  // it can wag its tail, but not sit down, because it could not get up again
  const page = await open();
  await dogIsHere(page, 'film');
  const sit = page.getByRole('button', { name: 'Sit', exact: true });
  await expect(page.getByRole('button', { name: 'Wag', exact: true })).toBeEnabled();
  await expect(sit).toBeDisabled();

  await tab(page, 'Dogs').click();
  await expect(page.getByText('Pepper is 98% painted')).toBeVisible();
  await page.getByRole('button', { name: 'Go on painting' }).click();
  await expect(page.getByText('Pepper is painted, and knows every trick now.')).toBeVisible({
    timeout: 90_000,
  });
  await expect(page.getByRole('progressbar')).toHaveCount(0);

  // the move that was painted here
  const stage = page.locator('.wander-stage');
  await sit.click();
  await expect.poll(() => stage.evaluate((box) => box.stage.view.rest)).toBe('sit');
  await stage.evaluate((box) => box.stage.play('rise'));
  await expect.poll(() => stage.evaluate((box) => box.stage.view.front?.name)).toBe(LAST);

  // a dog that is removed takes along what was painted of it
  await saved.change({ own: [], dog: 'shadow' });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((ok) => {
            indexedDB.open('wander-pets').onsuccess = ({ target: { result: db } }) => {
              const count = db.transaction('clips').objectStore('clips').count();
              count.onsuccess = () => {
                db.close();
                ok(count.result);
              };
            };
          }),
      ),
    )
    .toBe(0);
});

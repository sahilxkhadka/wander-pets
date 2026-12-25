import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { LIVE, dogIsHere, movement, pretendStrong } from './lib/dog.js';
import { expectNoFlaws } from './lib/flaws.js';

const errors = [];

test.beforeEach(async ({ page }) => {
  await pretendStrong(page);
  errors.length = 0;
  page.on('pageerror', (error) => errors.push(error.stack));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
});
test.afterEach(() => expect(errors).toEqual([]));

const LOOKS = { Filmed: 'film', 'Pixel art': 'pixel', Drawn: 'drawn', 'Live 3D': 'live' };
for (const [title, look] of Object.entries(LOOKS)) {
  test.describe(title, () => {
    const isLive = look === 'live';
    // without a graphics card every pixel and every hair of the live dog costs time
    if (isLive) test.use({ viewport: { width: 320, height: 560 }, deviceScaleFactor: 1 });

    test('the dog comes and does a trick', async ({ page }) => {
      if (isLive) {
        test.slow();
        await page.addInitScript(() => {
          window.wanderPetsTest = { hair: 12_000 };
        });
      }
      const timeout = isLive ? LIVE : undefined;
      await page.goto('./');
      await page.getByRole('radio', { name: title }).check();
      await dogIsHere(page, look, timeout);
      const tricks = page.getByRole('group', { name: 'Tricks' });
      await tricks.getByRole('button', { name: 'Spin' }).dispatchEvent('click');
      await page.waitForTimeout(600);
      await expect.poll(() => movement(page, { isLive }), { timeout }).toBeGreaterThan(0.02);
    });
  });
}

test('nothing of the 3D part is loaded for a filmed dog', async ({ page }) => {
  const scripts = [];
  page.on('response', async (response) => {
    if (response.url().endsWith('.js')) scripts.push(await response.text());
  });
  await page.goto('./');
  await page.getByRole('radio', { name: 'Filmed' }).check();
  await dogIsHere(page, 'film');
  expect(scripts.join().includes('WebGLRenderer')).toBe(false);
});

test('a home-made dog is painted, comes alive, and can be passed on', async ({ page, browser }) => {
  test.slow(); // painting takes its time
  await page.goto('./');
  await page.getByRole('button', { name: 'New dog' }).click();
  await dogIsHere(page, 'still');
  await page.getByRole('textbox', { name: 'Name' }).fill('Pepper');
  await page.getByRole('radio', { name: 'White', exact: true }).check();
  await expectNoFlaws(page, 'the editor');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Painting Pepper: \d+%$/ })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Pepper. Click to pet.' })).toBeVisible();
  await expect(page.locator('label', { hasText: 'Pepper' }).locator('img')).toBeVisible();
  const wag = page.getByRole('button', { name: 'Wag', exact: true });
  await expect(wag).toBeDisabled();

  // it comes alive with the first clip, and learns this trick with the second one
  await dogIsHere(page, 'film', 80_000);
  await expect(wag).toBeEnabled({ timeout: 80_000 });
  await expectNoFlaws(page, 'while it is painted');

  await page.reload();
  await dogIsHere(page, 'film');
  await expect(wag).toBeEnabled();
  await page.getByRole('button', { name: 'Stop for now' }).click();
  await expect(page.getByRole('heading', { name: /^Pepper is \d+% painted$/ })).toBeVisible();
  const { own } = await page.evaluate(() => JSON.parse(localStorage.getItem('wander-pets')));
  const { id: _, ...pepper } = own[0];
  expect(pepper).toMatchObject({ name: 'Pepper', base: 'shadow', coat: 'white' });

  // somebody else opens the link
  await page.evaluate(() => {
    navigator.clipboard.writeText = async (text) => {
      window.copied = text;
    };
  });
  await page.getByRole('button', { name: 'Copy a link to Pepper' }).click();
  const link = await page.evaluate(() => window.copied);
  const friend = await browser.newPage();
  await friend.goto(link);
  await expect(friend.getByRole('heading', { name: 'Pepper', exact: true })).toBeVisible();
  await friend.close();
});

test('a dog that waits comes to the front, and the one from there waits', async ({ page }) => {
  await page.goto('./');
  await dogIsHere(page);
  const waits = (name) => page.locator('label', { hasText: name }).locator('visible=true');
  const isBehind = (name) => page.locator(`img[src*="${name}"][data-spot]`);
  await expect(isBehind('rusty')).toBeVisible();
  await expect(isBehind('shadow')).toHaveCount(0);

  await waits('Rusty').click();
  await dogIsHere(page);
  await expect(page.getByRole('heading', { name: 'Rusty', exact: true })).toBeVisible();
  await expect(isBehind('rusty')).toHaveCount(0);
  await expect(isBehind('shadow')).toBeVisible();
});

test('a dog can be seen where it lives, and photographed in both places', async ({ page }) => {
  await page.goto('./');
  await dogIsHere(page);
  /** The colour in the upper left corner of a photo. */
  const corner = async () => {
    const [photo] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Save a photo' }).click(),
    ]);
    expect(photo.suggestedFilename()).toBe('Shadow.png');
    const data = (await readFile(await photo.path())).toString('base64');
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = new OffscreenCanvas(1, 1).getContext('2d');
      context.drawImage(image, 0, 0);
      return [...context.getImageData(0, 0, 1, 1).data];
    }, data);
  };
  const paper = await corner();
  expect(paper).toEqual([239, 180, 49, 255]);

  await page.getByRole('radio', { name: 'Snowy pines' }).check();
  await expect(page.locator('.wander-cutout')).toHaveCount(0);
  await dogIsHere(page);
  await expectNoFlaws(page, 'at home');
  const [red, , blue, solid] = await corner();
  expect(solid).toBe(255);
  expect(blue).toBeGreaterThan(red - 20); // snow and sky, no yellow
});

for (const colorScheme of ['light', 'dark']) {
  const when = colorScheme === 'dark' ? 'by night' : 'by day';
  test(`everything fits and can be read, with every dog, ${when}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    for (const dog of ['Shadow', 'Bodhi', 'Rusty', 'Tiger', 'Toffee']) {
      await page.getByRole('radio', { name: dog }).check();
      await expect(page.getByRole('heading', { name: dog, exact: true })).toBeVisible();
      await page.waitForTimeout(500); // the colours change softly
      await expectNoFlaws(page, `${dog}, ${when}`);
    }
  });
}

test('who prefers less motion sees a dog that waits', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('radio', { name: 'Filmed' }).check();
  await dogIsHere(page, 'film');
  await page.waitForTimeout(500);
  expect(await movement(page)).toBeLessThan(0.002);
});

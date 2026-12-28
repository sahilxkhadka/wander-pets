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
          window.wanderPetsTest = { hair: 12_000, patient: true };
        });
      }
      const timeout = isLive ? LIVE : undefined;
      await page.goto('./');
      await page.getByRole('radio', { name: title }).check({ force: true });
      await dogIsHere(page, look, timeout);
      const tricks = page.getByRole('group', { name: 'Tricks' });
      await tricks.getByRole('button', { name: 'Spin' }).dispatchEvent('click');
      await page.waitForTimeout(600);
      await expect.poll(() => movement(page, { isLive }), { timeout }).toBeGreaterThan(0.02);
    });
  });
}

test('in Safari, which has no see-through videos, the films play on a canvas', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'vendor', { get: () => 'Apple Computer, Inc.' });
  });
  await page.goto('./');
  await dogIsHere(page, 'film');
  await expect(page.locator('.wander-reels video')).toHaveCount(0);
  await expect(page.locator('.wander-reels canvas[aria-hidden]:visible')).toBeVisible();
  await page.getByRole('button', { name: 'Spin', exact: true }).dispatchEvent('click');
  await page.waitForTimeout(600);
  await expect.poll(() => movement(page)).toBeGreaterThan(0.02);
  // the place can be seen beside the dog, and the dog is solid
  const [side, middle] = await page.evaluate(() => {
    const film = [...document.querySelectorAll('.wander-reels canvas[aria-hidden]')].find(
      ({ style }) => style.visibility === 'visible',
    );
    const { width, height } = film;
    const copy = new OffscreenCanvas(width, height).getContext('2d');
    copy.drawImage(film, 0, 0);
    const { data } = copy.getImageData(0, 0, width, height);
    const solid = (x, y) => data[(Math.round(y * height) * width + Math.round(x * width)) * 4 + 3];
    return [solid(0.02, 0.02), Math.max(...[0.3, 0.4, 0.5].map((x) => solid(x, 0.5)))];
  });
  expect(side).toBe(0);
  expect(middle).toBeGreaterThan(250);
});

test('the tricks are in one row that slides', async ({ page, isMobile }) => {
  await page.goto('./');
  await dogIsHere(page);
  const row = page.getByRole('group', { name: 'Tricks' });
  const [first, last] = [row.getByRole('button').first(), row.getByRole('button').last()];
  const left = () => row.evaluate((box) => Math.round(box.scrollLeft));
  await row.scrollIntoViewIfNeeded();
  await expect(last).not.toBeInViewport();
  const tops = await row.getByRole('button').evaluateAll((all) => all.map((one) => one.offsetTop));
  expect(new Set(tops).size).toBe(1);

  const [more, before] = ['More tricks', 'Tricks before these'].map((name) =>
    page.getByRole('button', { name }),
  );
  if (isMobile) {
    await expect(more).toBeHidden(); // a finger does it
    const box = await row.boundingBox();
    await page.touchscreen.tap(box.x + box.width - 6, box.y + 50); // one that is cut off comes in
    await expect.poll(left).toBeGreaterThan(20);
    await expect(row.getByRole('button', { name: 'Spin' })).toBeInViewport({ ratio: 1 });
    return;
  }

  await expect(before).toBeHidden();
  while (await more.isVisible()) {
    const from = await left();
    await more.click();
    await expect.poll(left).toBeGreaterThan(from + 50);
    await page.waitForTimeout(700); // it slides
  }
  await expect(last).toBeInViewport({ ratio: 0.95 });
  await expect(before).toBeVisible();

  // the mouse pushes it back, and that is no click
  const box = await row.boundingBox();
  const [x, y] = [box.x + 100, box.y + 50];
  const end = await left();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 300, y, { steps: 10 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  expect(await left()).toBeLessThan(end - 250);
  await page.waitForTimeout(300);
  await expect(row.locator('[class*=_on_]')).toHaveCount(0);

  // the row follows the keyboard
  await row.evaluate((box) => (box.scrollLeft = 0));
  await first.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
  await expect(row.getByRole('button', { name: 'Roll over' })).toBeFocused();
  await expect(row.getByRole('button', { name: 'Roll over' })).toBeInViewport({ ratio: 1 });
});

test('the page takes on the colours of another place in one go', async ({ page }) => {
  await page.goto('./');
  await dogIsHere(page);
  const seen = await page.evaluate(async () => {
    const root = document.documentElement;
    const before = root.dataset.place;
    const other = [...document.querySelectorAll('input[type=radio]')].find(
      ({ value }) => value === 'tiger',
    );
    other.click();
    while (root.dataset.place === before) await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const fades = document.getAnimations().filter((fade) => fade instanceof CSSTransition);
    return fades.map((fade) => `${fade.transitionProperty} of ${fade.effect.target.className}`);
  });
  expect(seen).toEqual([]);
});

test('nothing of the 3D part is loaded for a filmed dog', async ({ page }) => {
  const scripts = [];
  page.on('response', async (response) => {
    if (response.url().endsWith('.js')) scripts.push(await response.text());
  });
  await page.goto('./');
  await page.getByRole('radio', { name: 'Filmed' }).check({ force: true });
  await dogIsHere(page, 'film');
  expect(scripts.join().includes('WebGLRenderer')).toBe(false);
});

test('a home-made dog is painted, comes alive, and can be passed on', async ({ page, browser }) => {
  test.slow(); // painting takes its time
  await page.goto('./');
  await page.getByRole('button', { name: 'New dog' }).click();
  await dogIsHere(page, 'still');
  await page.getByRole('textbox', { name: 'Name' }).fill('Pepper');
  await page.getByRole('radio', { name: 'White', exact: true }).check({ force: true });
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
  await expect(friend.getByRole('heading', { name: 'Pepper' })).toBeVisible();
  await friend.close();
});

for (const colorScheme of ['light', 'dark']) {
  const when = colorScheme === 'dark' ? 'by night' : 'by day';
  test(`everything fits and can be read, with every dog, ${when}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    for (const dog of ['Shadow', 'Bodhi', 'Rusty', 'Tiger', 'Toffee']) {
      await page.getByRole('radio', { name: dog }).check({ force: true });
      await expect(page.getByRole('heading', { name: dog, exact: true })).toBeVisible();
      await expectNoFlaws(page, `${dog}, ${when}`);
    }
  });
}

test('can be switched to dark and back, and stays that way', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  const ground = () =>
    page.evaluate(() => {
      const dot = new OffscreenCanvas(1, 1).getContext('2d');
      dot.fillStyle = getComputedStyle(document.documentElement).backgroundColor;
      dot.fillRect(0, 0, 1, 1);
      return dot.getImageData(0, 0, 1, 1).data[1];
    });
  expect(await ground()).toBeGreaterThan(200);
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  expect(await ground()).toBeLessThan(60);
  await expectNoFlaws(page, 'switched to dark');
  await page.setViewportSize({ width: 320, height: 640 });
  await expectNoFlaws(page, 'on a very small phone');

  // already dark before the scripts of the page have run
  await page.route('**/*.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '' }),
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  expect(await ground()).toBeLessThan(60);
  await page.unroute('**/*.js');
  await page.reload();
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  expect(await ground()).toBeGreaterThan(200);
});

test('on a phone nothing shows behind the photo while one scrolls', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'beside a wide page nothing scrolls below the photo');
  await page.goto('./');
  await dogIsHere(page);
  const seen = await page.evaluate(async () => {
    const photo = document.querySelector('.wander-stage').closest('figure');
    const around = photo.parentElement;
    const found = new Set();
    let stuck = 0;
    for (let y = 0; y < around.parentElement.offsetHeight; y += 23) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
      const { left, right, top, bottom } = photo.getBoundingClientRect();
      if (Math.round(top) !== 10) continue; // it scrolls with the page, before and after
      stuck++;
      // above it, beside it, and in the gaps that its round corners leave
      const spots = [2, 6].flatMap((h) => [0.1, 0.5, 0.9].map((w) => [innerWidth * w, h]));
      for (const x of [2, left - 3, left + 1, right - 1, right + 3, innerWidth - 2]) {
        spots.push([x, top + 1], [x, (top + bottom) / 2], [x, bottom - 1]);
      }
      for (const spot of spots) {
        const there = document.elementFromPoint(...spot);
        if (!around.contains(there)) found.add(there.outerHTML.slice(0, 80));
      }
    }
    return { stuck, found: [...found] };
  });
  expect(seen.stuck, 'places where the photo stays').toBeGreaterThan(10);
  expect(seen.found).toEqual([]);
});

test('who prefers less motion sees a dog that waits', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('radio', { name: 'Filmed' }).check({ force: true });
  await dogIsHere(page, 'film');
  await page.waitForTimeout(500);
  expect(await movement(page)).toBeLessThan(0.002);
});

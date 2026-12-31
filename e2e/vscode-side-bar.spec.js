// The page in the side bar of VS Code, with a clock that is moved by hand, so that minutes go by in a moment.
import { expect } from '@playwright/test';
import { expectNoFlaws } from './lib/flaws.js';
import { test } from './lib/side-bar.js';

const DOGS = ['bodhi', 'shadow', 'rusty', 'tiger', 'toffee'];
const asleep = { dog: 'bodhi', rest: 'sleep', x: 0, face: 1 };
const sitting = { dog: 'bodhi', rest: 'sit', x: 0, face: 1 };
const short = (bar) => bar.clips.map((clip) => clip.split('/')[1]);

const broken = {
  is: 'broken',
  title: 'cart.test.js:10',
  text: 'expected 18.08 to be 27.12',
  more: '6 files changed since it worked at 03:41 AM.',
  fetch: true,
  track: true,
  changed: true,
};
const agent = (more) => ({
  id: 'a',
  who: 'Claude',
  title: 'Fix the total of the cart',
  job: 'think',
  word: 'Simmering',
  what: '',
  turn: 1,
  helpers: 0,
  ...more,
});

const diary = { streak: 6, best: 6, today: { me: 38, ai: 1412 }, bones: 3 };

test.use({ viewport: { width: 300, height: 330 } });

test.describe('the dog', () => {
  test('trots in, stops in the middle, sits, sleeps, and then nothing runs', async ({ bar }) => {
    await bar.open({ motion: 'calm' });
    await bar.run(0.8);
    expect((await bar.look()).left, 'it comes from the left').toBeLessThan(0.2);
    await bar.until('sit');
    expect(Math.abs((await bar.kept()).x)).toBeLessThan(0.01);
    await bar.until('sleep', 'bodhi', 90);
    await bar.run(24);
    expect(await bar.drawnIn(600), 'pictures in ten minutes').toBe(0);
    const { left, right } = await bar.look();
    expect(left).toBeGreaterThan(0);
    expect(right).toBeLessThan(1);
  });

  test('has a life of its own while somebody is there, and sleeps when nobody is', async ({
    bar,
  }) => {
    await bar.open({ kept: asleep });
    await bar.until('sit');
    await bar.drawnIn(200);
    expect(new Set(short(bar)).size, 'different clips').toBeGreaterThan(6);
    await bar.until('sleep', 'bodhi', 120);
    await bar.run(24);
    expect(await bar.drawnIn(600), 'pictures in ten minutes').toBe(0);
    await bar.tell({ stir: true });
    await bar.until('sit');
  });

  test('gets a bone, and what is in the diary is said in one line', async ({ bar, page }) => {
    await bar.open({ kept: sitting, motion: 'calm' });
    await expect(page.locator('#day')).toBeHidden();
    await bar.tell({ day: diary });
    await expect(page.locator('#diary')).toHaveText('6-day streak 1,450 lines today');
    await page.getByRole('button', { name: 'Bone (3)', exact: true }).click();
    expect(await bar.told()).toEqual({ do: 'bone' });
    await bar.tell({ bone: true, day: { ...diary, bones: 0 } });
    await expect(page.locator('#bone')).toBeHidden();
    await bar.run(1);
    await bar.until('sit');
    for (const clip of ['trot', 'bow', 'wag']) expect(short(bar)).toContain(clip);
    await page.locator('#diary').click();
    expect(await bar.told()).toEqual({ do: 'diary' });
    await bar.tell({ day: null });
    await expect(page.locator('#day')).toBeHidden();
  });

  test('has a bone lying before it for a moment if nothing may move', async ({ bar }) => {
    await bar.open({ kept: sitting, motion: 'still' });
    const alone = await bar.look();
    await bar.tell({ bone: true });
    const bone = await bar.look();
    expect(bone.right, 'it lies in front of the dog').toBeGreaterThan(alone.right + 0.05);
    expect(bone.top, 'and not in the air').toBeCloseTo(alone.top, 2);
    await bar.run(5);
    expect(await bar.look()).toEqual(alone);
  });

  test('gets two bones one after the other', async ({ bar }) => {
    await bar.open({ kept: sitting, motion: 'calm' });
    await bar.tell({ bone: true });
    await bar.run(1);
    await bar.tell({ bone: true });
    let eaten = 0;
    let away = false;
    for (let i = 0; i < 300; i++) {
      await bar.run(0.1);
      const gone = (await bar.look()).count < 500; // of the dog there are thousands
      if (gone && !away) eaten++;
      away = gone;
    }
    expect(eaten, 'so often it runs out of the view for one').toBe(2);
  });

  for (const [how, more] of [
    ['nothing may move', { there: false }],
    ['there is work', {}],
  ]) {
    test(`comes home if something happens while it is outside and ${how}`, async ({ bar }) => {
      await bar.open({ kept: sitting });
      await bar.tell({ bone: true });
      let gone = false;
      for (let i = 0; i < 60 && !gone; i++) {
        await bar.run(0.1);
        gone = (await bar.look()).count < 500;
      }
      expect(gone).toBe(true);
      await bar.tell(more);
      await bar.tell({ pack: [agent({ job: 'ask', what: 'may it push?' })] });
      await bar.run(6);
      expect((await bar.look()).count).toBeGreaterThan(500);
      expect(Math.abs((await bar.kept()).x)).toBeLessThan(0.01);
    });
  }

  test('of an agent that has gone takes over from another dog', async ({ bar, page }) => {
    await page.setViewportSize({ width: 420, height: 300 });
    await bar.open({ kept: sitting });
    const other = agent({ id: 'b', title: 'Docs', word: 'Cooking' });
    await bar.tell({ pack: [agent(), other] });
    await bar.run(8);
    const both = await bar.look();
    await bar.tell({ pack: [other] });
    await bar.run(12);
    const one = await bar.look();
    expect(one.right - one.left, 'one dog is not as wide as two').toBeLessThan(
      (both.right - both.left) * 0.8,
    );
  });

  test('is petted by a click, Enter and the space bar', async ({ bar, page }) => {
    await bar.open({ kept: sitting, motion: 'calm' });
    for (const pet of [
      () => page.mouse.click(150, 130),
      () => page.locator('#scene').press('Enter'),
      () => page.locator('#scene').press(' '),
    ]) {
      bar.clips.length = 0;
      expect((await bar.look('red')).count).toBe(0);
      await pet();
      await bar.run(1.2);
      expect((await bar.look('red')).count, 'a heart').toBeGreaterThan(60);
      await bar.run(8);
    }
  });

  test('runs after a ball, brings it back and sits down with it', async ({ bar, page }) => {
    await bar.open({ kept: sitting });
    await page.mouse.click(270, 12);
    await bar.run(0.3);
    expect((await bar.look('blue')).left, 'it flies on the right').toBeGreaterThan(0.5);
    let away = false;
    for (let i = 0; i < 90 && !away; i++) {
      await bar.run(0.1);
      away = (await bar.look()).count < 60;
    }
    expect(away, 'the dog runs out of the view').toBe(true);
    await bar.until('sit');
    await bar.run(3);
    expect(Math.abs((await bar.kept()).x)).toBeLessThan(0.1);
    expect((await bar.look('blue')).top, 'it lies on the ground').toBeGreaterThan(0.8);
  });

  test('leaves when another one is called', async ({ bar, page }) => {
    await bar.open({ kept: sitting });
    await bar.tell({ dog: 'toffee', name: 'Toffee', look: 'pixels' });
    await bar.until('sit', 'toffee');
    expect(bar.clips).toContain('bodhi/trot');
    expect(bar.clips).toContain('toffee/trot');
    await expect(page.locator('#scene')).toHaveAccessibleName(/^Toffee/);
  });

  test('can be one that somebody made, with puppies of its own', async ({ bar, page }) => {
    const at = 'http://wander.pets/dist/dogs'; // its pictures are elsewhere, for example those of Rusty
    const bruno = { dog: 'own-1', name: 'Bruno', look: 'pixels', at: `${at}/rusty` };
    await bar.open({ kept: sitting });
    await bar.tell({ ...bruno, pup: `${at}/bodhi-pup` });
    await bar.until('sit', 'own-1');
    await expect(page.locator('#scene')).toHaveAccessibleName(/^Bruno/);
    expect(bar.clips).toContain('rusty/trot');

    await bar.tell({ pack: [agent({ helpers: 1 })] });
    await expect.poll(() => bar.run(0.5).then(() => bar.clips.join())).toContain('bodhi-pup/');
    await bar.tell({ pack: [agent()] });
    await bar.run(12);
    await bar.tell({ ...bruno, pup: `${at}/tiger-pup` }); // now its own are painted
    await bar.tell({ pack: [agent({ helpers: 1 })] });
    await expect.poll(() => bar.run(0.5).then(() => bar.clips.join())).toContain('tiger-pup/');
  });

  test('wears a hat at Christmas', async ({ bar, page }) => {
    const reds = () =>
      page.evaluate(() => {
        const canvas = document.querySelector('#dog');
        const all = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let count = 0;
        for (let i = 0; i < all.length; i += 4) {
          if (all[i] > 200 && all[i + 1] < 90 && all[i + 2] < 100) count++;
        }
        return count;
      });
    await bar.open({ kept: sitting, day: '2026-12-25' });
    expect(await reds()).toBeGreaterThan(30);
  });

  test('moves only with the news for people who want less motion', async ({ bar, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await bar.open();
    expect((await bar.look()).count).toBeGreaterThan(1000);
    await bar.tell(broken);
    expect(await bar.drawnIn(60)).toBeLessThanOrEqual(2);
    expect((await bar.look('red')).count, 'the sign').toBeGreaterThan(0);
    // they may want the dog to move all the same
    await bar.tell({ dog: 'bodhi', name: 'Bodhi', look: 'pixels', motion: 'lively', moves: true });
    await bar.tell({ pack: [agent()] });
    expect(await bar.drawnIn(60)).toBeGreaterThan(60);
  });

  test('stays in its colours, in dots and in letters', async ({ bar, page }) => {
    await bar.open({ kept: asleep });
    const picture = () => page.evaluate(() => document.querySelector('#dog').toDataURL());
    const seen = new Set([await picture()]);
    for (const look of ['large', 'dots', 'code']) {
      await bar.tell({ dog: 'bodhi', name: 'Bodhi', look });
      expect((await bar.look()).count, look).toBeGreaterThan(60);
      seen.add(await picture());
    }
    expect(seen.size).toBe(4);
    await page.evaluate(() => {
      document.documentElement.style.setProperty('--vscode-foreground', '#3b3b3b');
      document.body.classList.replace('vscode-dark', 'vscode-light');
    });
    await bar.settle();
    seen.add(await picture());
    expect(seen.size, 'and it follows the theme').toBe(5);
  });
});

test.describe('when something breaks', () => {
  test('the dog wakes up, and the page says what it can do', async ({ bar, page }) => {
    await page.setViewportSize({ width: 398, height: 400 });
    await bar.open({ kept: asleep, motion: 'calm' });
    await bar.tell(broken);
    await bar.until('sit');
    await bar.run(3);
    expect(short(bar)).toEqual(['sleep', 'sleep-down', 'down-sit', 'tilt']);
    await expect(page.locator('#news')).toContainText('expected 18.08 to be 27.12');
    for (const [name, order] of [
      ['Take me there', 'fetch'],
      ['Track it down', 'track'],
      ['What changed', 'changed'],
    ]) {
      await page.getByRole('button', { name }).click();
      expect(await bar.told()).toEqual({ do: order });
    }
    await page.getByRole('link', { name: 'cart.test.js:10' }).press('Enter');
    expect(await bar.told()).toEqual({ do: 'fetch' });
  });

  test('the dog goes to and fro while it tracks', async ({ bar }) => {
    await bar.open({ kept: sitting });
    await bar.tell({ is: 'tracking', title: 'Run 3 of about 6', text: '6 changes left' });
    let [left, right] = [1, 0];
    for (let i = 0; i < 80; i++) {
      await bar.run(0.5);
      const dog = await bar.look();
      left = Math.min(left, dog.left);
      right = Math.max(right, dog.right);
    }
    expect(left).toBeLessThan(0.12);
    expect(right).toBeGreaterThan(0.88);
    await bar.tell({ is: 'found', title: 'cart.js:6', text: 'This change breaks npm test.' });
    await bar.until('sit');
  });

  for (const [i, dog] of DOGS.entries()) {
    test(`${dog} celebrates when it works again, and is never cut off`, async ({ bar }) => {
      const kept = { dog, rest: 'sit', x: [-22, 22, 0, 22, -22][i], face: i % 2 ? -1 : 1 };
      await bar.open({ dog, kept, random: (i + 0.5) / 5 });
      await bar.tell({ is: 'fixed', title: 'npm test works again' });
      for (let k = 0; k < 24; k++) {
        await bar.run(0.5);
        const { left, right, bottom } = await bar.look();
        expect(left, short(bar).at(-1)).toBeGreaterThan(0);
        expect(right, short(bar).at(-1)).toBeLessThan(1);
        expect(bottom, short(bar).at(-1)).toBeLessThanOrEqual(1);
      }
      expect(bar.clips.length).toBeGreaterThan(1);
    });
  }

  test('the words stay when the pictures are missing', async ({ bar, page }) => {
    await bar.open({ kept: asleep });
    await page.route('**/tilt.bin', (route) => route.fulfill({ status: 404, body: '' }));
    await bar.tell(broken);
    await bar.run(6);
    await expect(page.locator('#scene')).toBeHidden();
    await expect(page.locator('#news b')).toHaveText('cart.test.js:10');
  });
});

test.describe('while coding agents work', () => {
  test('the dog goes on for as long as they do, with one word after the other', async ({
    bar,
    page,
  }) => {
    await bar.open({ kept: sitting });
    await bar.tell({ pack: [agent({ word: undefined })] }); // as in the panel of Claude Code
    const words = new Set();
    for (let i = 0; i < 60; i++) {
      expect(await bar.drawnIn(10), `pictures in 10 seconds, after ${i * 10}`).toBeGreaterThan(2);
      words.add(await page.locator('#pack b').textContent());
    }
    expect(words.size, 'words in ten minutes').toBeGreaterThan(12);
    await bar.tell({ pack: [agent({ word: 'Moonwalking' })] });
    await bar.run(4);
    await expect(page.locator('#pack b')).toHaveText('Moonwalking…'); // what Claude says itself comes first
  });

  test('a calm dog performs, then holds still, and performs less and less', async ({
    bar,
    page,
  }) => {
    await bar.open({ kept: asleep, motion: 'calm' });
    await bar.tell({ pack: [agent()] });
    await expect(page.locator('#pack > div')).toHaveText('Simmering…Fix the total of the cart');
    await bar.until('sit');
    await bar.run(8);
    const slow = await bar.drawnIn(5);
    expect(slow, 'only what is around it moves').toBeGreaterThan(4);
    expect(slow).toBeLessThan(17);
    await bar.drawnIn(900);
    const later = await bar.drawnIn(240);
    expect(later, 'pictures in four minutes, a quarter of an hour later').toBeGreaterThan(60);
    expect(later).toBeLessThan(320);
  });

  test('one that needs somebody says so, aloud too, and a click leads there', async ({
    bar,
    page,
  }) => {
    await bar.open({ kept: sitting });
    await bar.tell({ pack: [agent({ job: 'ask', what: 'may it run npm test?' })] });
    const line = page.locator('#pack > div');
    await expect(line).toHaveText('Claude needs youmay it run npm test?');
    await expect(page.locator('#aloud')).toHaveText('Claude needs you: may it run npm test?');
    await line.click();
    expect(await bar.told()).toEqual({ go: 'a' });

    const done = { job: 'done', word: undefined, took: 254, what: 'npm test passes' };
    await bar.tell({ pack: [agent(done)] });
    await expect(line).toHaveText('Claude is donenpm test passes, 4 min');
    await bar.tell({ pack: [] });
    await expect(line).toHaveCount(0);
  });

  test('every agent has a dog, and every helper a puppy', async ({ bar }) => {
    await bar.open({ kept: sitting });
    const one = await bar.look();
    await bar.tell({ pack: [agent({ helpers: 2 }), agent({ id: 'b', title: 'Write tests' })] });
    await bar.run(12);
    const all = await bar.look();
    expect(all.count).toBeGreaterThan(one.count * 0.8);
    expect(all.right - all.left).toBeGreaterThan((one.right - one.left) * 1.3);
    expect(new Set(bar.clips.map((clip) => clip.split('/')[0])).size).toBeGreaterThan(2);
    await bar.tell({ pack: [] });
    await bar.run(30);
    expect((await bar.kept()).dog).toBe('bodhi');
  });

  test('the dog goes on in a window in the back, until they are done', async ({ bar }) => {
    await bar.open({ kept: sitting });
    await bar.tell({ there: false });
    await bar.run(15); // it ends what it is doing
    expect(await bar.drawnIn(60), 'with nobody at work').toBeLessThanOrEqual(2);
    await bar.tell({ pack: [agent()] });
    await bar.run(5);
    expect(await bar.drawnIn(60), 'with somebody at work').toBeGreaterThan(60);
    await bar.tell({ pack: [agent({ job: 'done', took: 60 })] });
    await bar.run(15);
    expect(await bar.drawnIn(120), 'afterwards').toBeLessThanOrEqual(2);
  });

  test('a calm dog holds still in a window in the back', async ({ bar, page }) => {
    await bar.open({ kept: sitting, motion: 'calm' });
    await bar.tell({ there: false });
    await bar.tell({ pack: [agent()] });
    await bar.run(1);
    expect(await bar.drawnIn(120)).toBeLessThanOrEqual(2);
    await expect(page.locator('#pack')).toContainText('Simmering…');
  });
});

for (const theme of ['dark', 'light', 'contrast']) {
  test(`everything fits, in every size of the view, in the ${theme} theme`, async ({
    bar,
    page,
  }) => {
    await bar.open({ kept: sitting, theme });
    if (theme !== 'light') await bar.tell({ day: diary });
    const seen = [
      broken,
      { is: 'running', title: 'npm test' },
      {
        ...broken,
        title: 'CheckoutSummary.test.tsx:128',
        text: "TypeError: Cannot read properties of undefined (reading 'quantity')",
      },
      { is: 'tracking', title: 'Run 3 of about 6', text: '6 changes left' },
      { is: 'fixed', title: 'npm test works again' },
      { pack: [agent()] },
      { pack: [agent(), agent({ id: 'b', job: 'ask', what: 'may it run npm run docs?' })] },
      { pack: [agent({ job: 'sorry', what: 'no answer from the model' }), agent({ id: 'b' })] },
    ];
    for (const [width, height] of [
      [172, 122],
      [300, 118],
      [300, 160],
      [300, 360],
      [398, 330],
      [700, 600],
    ]) {
      await page.setViewportSize({ width, height });
      for (const [i, message] of seen.entries()) {
        await bar.tell({ pack: [] });
        await bar.tell(message);
        await bar.settle(20);
        const what = `${width} by ${height}, message ${i}`;
        const over = await page.evaluate(() => {
          const { scrollWidth, scrollHeight } = document.documentElement;
          return [scrollWidth - innerWidth, scrollHeight - innerHeight];
        });
        expect(over[0], `${what}: wider than the view`).toBeLessThanOrEqual(0);
        if (height < 200 || height > 340) {
          expect(over[1], `${what}: higher than the view`).toBeLessThanOrEqual(0);
        }
        await expectNoFlaws(page, what, { target: 19, text: 12 });
      }
    }
  });
}

// Takes the pictures for the diary, one of every scene and one for every badge, from the page itself: npm run album, after
// npm run build. They go into media/ as one picture for dark themes and one for light ones, with the places in album.css.
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { openIn, tell } from '../../../e2e/lib/vscode.js';
import { ALBUM, nameOf } from '../page/scenes.js';
import { page as html } from '../src/page.ts';

const from = createRequire(join(import.meta.dirname, '../../../package.json'));
const { chromium } = from('@playwright/test');
const sharp = from('sharp');
const media = join(import.meta.dirname, '../media');

const [W, H] = [260, 188]; // of a scene, in pixels: all of the canvas in a view of this width
const S = 48; // of the picture for a badge
const ACROSS = 7;
const DOWN = Math.ceil(ALBUM.length / ACROSS);

/** These two are only for badges. The letters are the colours of page/props.js. */
const OWN = {
  tree: `
.....kkkkkkkk.....
...kknnwnnnnnkk...
..knnwnnnnNnnnnk..
.knwnnnnnnnnNnnnk.
.knnnnNnnnnnnnnNk.
knnnnnnnnnnNnnnnnk
knnNnnnnnnnnnnnNnk
knnnnnnNnnnnnNnnNk
kNnnnnnnnnNnnnnNNk
.kNnnNnnnnnnnNNNk.
.kkNNnnnNnnNNNNkk.
...kkNNNNNNNNkk...
.....kkkCCkkk.....
.......kcCk.......
.......kcCk.......
.......kcCk.......
.......kcCk.......
......kccCCk......
.....kccCCCCk.....
.....kkkkkkkk.....`,
  crescent: `
......kkkkk.....
....kkyyyyyk....
...kyyyyykk.....
..kyyyykk.......
.kyyyyk......k..
.kyyyk......kwk.
kyyyyk.....kwwwk
kyyyk.......kwk.
kyyyk........k..
kyyyyk..........
kyyyyyk......kk.
.kyyyyykk..kkyk.
.kYyyyyyykkyyyk.
..kYyyyyyyyyyk..
...kYYyyyyyYk...
....kkYYYYkk....
......kkkk......`,
};
/** For each badge something the dog knows from its scenes, in page/props.js, and which of its pictures. */
const BADGES = {
  first: ['ball'],
  'streak-3': ['hydrant'],
  'streak-7': ['tree'],
  'streak-30': ['heart'],
  'streak-100': ['plant', 3],
  'day-100': ['star'],
  'me-1000': ['laptop'],
  'ai-1000': ['spark'],
  'ai-25000': ['sheep'],
  'turns-50': ['phones'],
  'hours-10': ['sand'],
  'fixed-1': ['bone'],
  'fixed-25': ['lens'],
  'met-10': ['butterfly'],
  'met-30': ['globe'],
  night: ['crescent'],
  early: ['chick'],
};
/** The second in which a scene looks best, where that is not the third. */
const AT = { egg: 9, garden: 9, paint: 8, smoosh: 1, ponder: 7, storm: 4, snow: 6, space: 5 };

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

async function scene(name, theme) {
  const page = await browser.newPage({ viewport: { width: W, height: 400 } });
  const go = await openIn(page, html, { theme, ground: 'sideBar-background', random: 0 });
  await page.clock.install({ time: new Date('2026-06-01T12:00:00') });
  await go();
  await page.clock.pauseAt(new Date('2026-06-01T12:00:01'));
  const run = async (seconds) => {
    for (let i = 0; i < seconds * 12; i++) {
      await page.clock.runFor(1000 / 12);
      if (i % 3 === 0) await new Promise((done) => setTimeout(done, 12)); // pictures load in real time
    }
  };
  await tell(page, { dog: 'bodhi', name: 'Bodhi', look: 'pixels', motion: 'lively' });
  await tell(page, { is: 'quiet' });
  await run(5);
  const word = nameOf(name);
  const pal = { id: 'a', who: 'Claude', title: '', job: 'think', what: '', helpers: 0, turn: 1 };
  await tell(page, { pack: [{ ...pal, word }] });
  await run(AT[name] ?? 3);
  const take = () =>
    page.evaluate(() => {
      const dog = document.querySelector('#dog');
      const { width: w, height: h } = dog;
      const g = dog.getContext('2d');
      const cut = [0, w - 1].some((x) => g.getImageData(x, 0, 1, h).data.some(Boolean));
      return [w, h, dog.toDataURL().split(',')[1], cut];
    });
  let data = await take();
  // something is just passing the edge: a moment later it has gone, unless it is as wide as the picture
  for (let i = 0, next = data; next[3] && i < 12; i++) {
    await run(0.25);
    next = await take();
    if (!next[3]) data = next;
  }
  await page.close();
  if (data[0] !== W || data[1] !== H) {
    throw new Error(`the canvas has ${data[0]} by ${data[1]} pixels`);
  }
  return Buffer.from(data[2], 'base64');
}

/** The things for the badges, painted with the same brush. */
async function things(theme) {
  const page = await browser.newPage();
  const go = await openIn(page, html, { theme, ground: 'editor-background' });
  await go();
  const data = await page.evaluate(
    async ([names, s, own]) => {
      const looks = await import('/page/looks.js');
      const { ART } = await import('/page/props.js');
      for (const n in own) ART[n] = [own[n].trim().split('\n')];
      const T = looks.theme();
      const image = new ImageData(s * names.length, s);
      const data = new Uint32Array(image.data.buffer);
      names.forEach(([name, frame = 0], i) => {
        const [w, h] = looks.size(name, frame);
        const k = [4, 2, 1].find((k) => Math.max(w, h) * k <= s - 2); // so many times as large
        const f = Math.min(k, 2);
        const paper = { data, W: s * names.length, H: s, f };
        const brush = new looks.Brush(paper, 'pixels', looks.inks(T), T);
        const at = [(i * s + (s - w * k) / 2) / f, (s - h * k) / 2 / f];
        brush.art(name, frame, ...at, { big: k > 2 });
      });
      const canvas = new OffscreenCanvas(image.width, s);
      canvas.getContext('2d').putImageData(image, 0, 0);
      const blob = await canvas.convertToBlob();
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    [Object.values(BADGES), S, OWN],
  );
  await page.close();
  return Buffer.from(data);
}

const place = (i) => ({ left: (i % ACROSS) * W, top: Math.floor(i / ACROSS) * H });
for (const theme of ['dark', 'light']) {
  const all = [...ALBUM];
  const pictures = [];
  const work = async () => {
    for (let name; (name = all.shift());) {
      pictures.push({ input: await scene(name, theme), ...place(ALBUM.indexOf(name)) });
    }
  };
  await Promise.all(Array.from({ length: 4 }, work));
  pictures.push({ input: await things(theme), left: 0, top: DOWN * H });
  const size = { width: ACROSS * W, height: DOWN * H + S };
  await sharp({ create: { ...size, channels: 4, background: '#0000' } })
    .composite(pictures)
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(join(media, `album-${theme}.webp`));
}
await browser.close();

const css = `/* Made by tools/album.mjs: where each picture is in album-dark.webp and album-light.webp. */
${ALBUM.map((name, i) => `.scene-${name}{--x:${-place(i).left / 2}px;--y:${-place(i).top / 2}px}`).join('\n')}
${Object.keys(BADGES)
  .map((id, i) => `.badge-${id}{--x:${-i * S}px;--y:${-DOWN * H}px}`)
  .join('\n')}`;
const to = join(media, 'album.css');
await writeFile(to, await format(css, { ...(await resolveConfig(to)), parser: 'css' }));

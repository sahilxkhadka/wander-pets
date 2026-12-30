import { test as base } from '@playwright/test';
import { page as html } from '../../extensions/vscode/src/page.ts';
import { openIn, tell } from './vscode.js';

const PICTURES = 12; // in a second

/** The page in the side bar of VS Code, alone in a browser, with a clock that is moved by hand. */
export class SideBar {
  /** The clips it has asked for: bodhi/sit. */
  clips = [];
  constructor(page) {
    this.page = page;
  }

  /** kept: where the dog was when the page was closed. motion: the setting, as it is when nobody has changed it. */
  async open({
    dog = 'bodhi',
    kept = null,
    random,
    theme = 'dark',
    day = '2026-06-01',
    motion = 'lively',
  } = {}) {
    const { page } = this;
    const go = await openIn(page, html, {
      ...{ kept, random, theme },
      ground: 'sideBar-background',
      asked: (file) => {
        const clip = /dogs\/(.+)\.bin$/.exec(file);
        if (clip) this.clips.push(clip[1]);
      },
    });
    const start = new Date(`${day}T12:00:00`);
    await page.clock.install({ time: start });
    await go();
    await page.clock.pauseAt(new Date(start.getTime() + 1000));
    await this.tell({ dog, name: dog[0].toUpperCase() + dog.slice(1), look: 'pixels', motion });
    await this.tell({ is: 'quiet' });
    await this.settle(200);
  }

  /** Sends a message to the page, as the extension does. */
  async tell(message) {
    await tell(this.page, message);
  }
  /** What the page has told the extension last. */
  told() {
    return this.page.evaluate(() => window.told.at(-1));
  }
  kept() {
    return this.page.evaluate(() => window.kept);
  }

  /** Real time, for pictures to load. The clock of the page stands still. */
  settle(ms = 50) {
    return new Promise((done) => setTimeout(done, ms));
  }
  /** Lets so many seconds go by, picture after picture. */
  async run(seconds) {
    for (let i = 0; i < seconds * PICTURES; i++) {
      await this.page.clock.runFor(1000 / PICTURES);
      if (i % 5 === 0) await this.settle(5);
    }
  }
  /** Lets time go by until the dog has come to this rest. */
  async until(rest, dog, seconds = 60) {
    for (let i = 0; i < seconds * 2; i++) {
      const kept = await this.kept();
      if (kept?.rest === rest && (!dog || kept.dog === dog)) return;
      await this.run(0.5);
    }
    throw new Error(`the dog has not come to "${rest}" in ${seconds} seconds`);
  }
  /** Lets time go by, and says how many pictures have been drawn in it. */
  async drawnIn(seconds) {
    await this.page.evaluate(() => {
      const brush = document.querySelector('#dog').getContext('2d');
      brush.count ??= 0;
      if (brush.watched) return;
      const put = brush.putImageData.bind(brush);
      brush.watched = true;
      brush.putImageData = (...args) => {
        brush.count++;
        put(...args);
      };
    });
    const count = () =>
      this.page.evaluate(() => document.querySelector('#dog').getContext('2d').count);
    const before = await count();
    for (let i = 0; i < seconds; i += 5) {
      await this.page.clock.runFor(5000);
      await this.settle(5);
    }
    return (await count()) - before;
  }
  /** Where the dog can be seen on its canvas, in shares of it, and how many pixels it has. colour: count only those. */
  look(colour) {
    return this.page.evaluate((colour) => {
      const { width, height } = document.querySelector('#dog');
      const { data } = document
        .querySelector('#dog')
        .getContext('2d')
        .getImageData(0, 0, width, height);
      const is = {
        blue: (r, g, b) => b > 170 && r < 110,
        red: (r, g, b) => r === 241 && g === 76 && b === 76,
      }[colour];
      let count = 0;
      let [left, top, right, bottom] = [width, height, 0, 0];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] <= 200 || (is && !is(data[i], data[i + 1], data[i + 2]))) continue;
        const x = (i / 4) % width;
        const y = Math.floor(i / 4 / width);
        count++;
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
      return {
        count,
        left: left / width,
        right: right / width,
        top: top / height,
        bottom: bottom / height,
      };
    }, colour);
  }
}

export const test = base.extend({
  bar: async ({ page }, use) => {
    const flaws = [];
    page.on('pageerror', (error) => flaws.push(error.message));
    await use(new SideBar(page));
    if (flaws.length) throw new Error(`the page has made mistakes:\n${flaws.join('\n')}`);
  },
});

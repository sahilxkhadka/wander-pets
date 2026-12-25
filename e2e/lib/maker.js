import { test as base, expect } from '@playwright/test';
import { makerPage } from '../../extensions/vscode/src/page.ts';
import { openIn, tell } from './vscode.js';

/** The page of the VS Code extension where somebody makes a dog, alone in a browser. */
export class Maker {
  constructor(page) {
    this.page = page;
    this.picture = page.getByRole('img', { name: /: (standing|sitting|face)$/ });
  }

  /** kept: the dog somebody was making when the page was closed; kennel: what the extension knows about the dogs. */
  async open({ kept = null, theme, kennel } = {}) {
    const go = await openIn(this.page, makerPage, { kept, theme, ground: 'editor-background' });
    await go();
    await expect.poll(() => this.told()).toContainEqual({ ready: true });
    await this.tell(kennel);
  }
  async tell(kennel) {
    await tell(this.page, { dogs: [], lives: null, painting: null, most: 12, ...kennel });
  }
  /** All that the page has told the extension. */
  told() {
    return this.page.evaluate(() => window.told);
  }
  /** Waits until the page has told the extension something of this kind, and gives it. */
  async hears(kind) {
    const find = async () => (await this.told()).findLast((message) => message[kind]);
    await expect.poll(find, { timeout: 15_000 }).toBeTruthy();
    return (await find())[kind];
  }

  async choose(group, name) {
    const choice = this.page.getByRole('group', { name: group });
    await choice.getByRole('radio', { name, exact: true }).check({ force: true });
  }

  /** How bright the dog in the picture is, from 0 to 255, and how much of the picture it fills. */
  look() {
    return this.picture.evaluate((canvas) => {
      const { width, height } = canvas;
      if (!canvas.closest('[data-state="there"]')) return null;
      const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
      let sum = 0;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 250) continue; // its shadow, or nothing
        sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
        count++;
      }
      return { bright: sum / count, share: count / (width * height), width };
    });
  }
}

export const test = base.extend({
  maker: async ({ page }, use) => {
    const flaws = [];
    page.on('pageerror', (error) => flaws.push(error.message));
    page.on('console', (message) => message.type() === 'error' && flaws.push(message.text()));
    await use(new Maker(page));
    if (flaws.length) throw new Error(`the page has made mistakes:\n${flaws.join('\n')}`);
  },
});

import { expect } from '@playwright/test';

/**
 * A dog that may choose its look is pixel art on a weak computer. The tests want the same one everywhere, also on the
 * two cores that GitHub lends.
 */
export const pretendStrong = (page) =>
  page.addInitScript(() => {
    const is = (value) => ({ get: () => value });
    Object.defineProperties(Navigator.prototype, {
      hardwareConcurrency: is(4),
      deviceMemory: is(8),
    });
  });

/** How long a live dog may take to come: a computer without a graphics card draws one picture a second, or less. */
export const LIVE = 100_000;

/** Wait until the dog is there, in this look if one is given, and no older picture lies over it. */
export async function dogIsHere(page, look, timeout = 20_000) {
  const stage = page.locator('.wander-stage');
  const soon = { timeout };
  await expect(stage).toHaveAttribute('data-look', look ?? /./, soon);
  const busy = page.locator('.wander-pets [role=status], .wander-pets[aria-busy=true]');
  await expect(busy).toHaveCount(0, soon);
  await expect(page.locator('.wander-curtain')).toHaveCount(0, soon);
}

const screenshot = async (page) => {
  const clip = await page.locator('.wander-stage').boundingBox();
  return (await page.screenshot({ clip })).toString('base64');
};

/** Without a graphics card a screenshot of the live dog can take minutes, so it is asked for a picture itself. */
const livePicture = (page) =>
  page.locator('.wander-stage').evaluate(({ stage: { view } }) => {
    view.draw();
    return view.canvas.toDataURL().split(',')[1];
  });

/** How much of the picture changes within so many milliseconds, from 0 to 1. */
export async function movement(page, { ms = 400, isLive = false } = {}) {
  const shot = () => (isLive ? livePicture : screenshot)(page);
  const before = await shot();
  await page.waitForTimeout(ms);
  const after = await shot();
  // compared in an empty page, because an extension does not let its own pages load pictures from elsewhere
  const eye = await page.context().newPage();
  const share = await eye.evaluate(
    async (pictures) => {
      const [a, b] = await Promise.all(
        pictures.map(async (data) => {
          const image = new Image();
          image.src = `data:image/png;base64,${data}`;
          await image.decode();
          const { width, height } = image;
          const context = new OffscreenCanvas(width, height).getContext('2d');
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, width, height).data;
        }),
      );
      let changed = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 16) changed++;
      return changed / (a.length / 4);
    },
    [before, after],
  );
  await eye.close();
  return share;
}

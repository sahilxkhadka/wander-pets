// @vitest-environment jsdom
// What the looks that are worked out while they move do on a computer that cannot keep up: less of everything.
import { expect, it, vi } from 'vitest';
import { DrawnView } from '../src/looks/drawn.js';
import { DogView } from '../src/looks/live.js';

it('draws the live dog with less at once when it hardly moves, and says so when that is no help', () => {
  const view = { level: 0, seen: 0, slow: 0, crawled: 0, quality: vi.fn(), on: { slow: vi.fn() } };
  const pictures = (many, seconds) => {
    for (let i = 0; i < many; i++) DogView.prototype.adapt.call(view, seconds, 24);
  };
  pictures(200, 0.042);
  expect(view.level).toBe(0);
  pictures(2, 1.5); // a hitch
  pictures(1, 0.042);
  expect(view.level).toBe(0);
  pictures(3, 1.5);
  expect(view.level).toBe(3);
  expect(view.on.slow).not.toHaveBeenCalled();
  pictures(9, 0.5);
  expect(view.on.slow).toHaveBeenCalledOnce();
});

it('paints the drawn dog with fewer points when that takes too long, but never too few', () => {
  const view = { fine: 1, takes: 0, ratio: 2.5, fit: vi.fn(() => (view.ratio = 2.5 * view.fine)) };
  const pictures = (ms) => {
    for (let i = 0; i < 300; i++) DrawnView.prototype.adapt.call(view, ms);
  };
  pictures(8);
  expect(view.fit).not.toHaveBeenCalled();
  pictures(30);
  expect(view.ratio).toBeLessThan(1.5);
  expect(view.ratio).toBeGreaterThanOrEqual(1);
});

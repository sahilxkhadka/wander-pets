// @vitest-environment jsdom
// What plays the films that one can see through. That they look right is seen in e2e/.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VideoPlayer } from '../src/player/video.js';
import { isKey, readWebm } from '../src/player/webm.js';
import { webm } from '../src/studio/webm.js';

describe('reads a film', () => {
  const film = join(import.meta.dirname, '../../assets/film');

  it('of the five, as ffmpeg writes it', () => {
    const { n, fps } = JSON.parse(readFileSync(join(film, 'shadow.json'), 'utf8')).clips.spin;
    const pictures = readWebm(new Uint8Array(readFileSync(join(film, 'shadow/spin.webm'))));
    expect(pictures).toHaveLength(n);
    pictures.forEach(({ t, colour, solid }, i) => {
      expect(t).toBeCloseTo(i / fps, 2);
      expect(colour.length).toBeGreaterThan(0);
      expect(solid.length).toBeGreaterThan(0);
    });
    const [first, second] = pictures;
    expect([isKey(first.colour), isKey(first.solid)]).toEqual([true, true]);
    expect(isKey(second.colour)).toBe(false);
  });

  it('of a home-made dog, as the studio writes it', async () => {
    const frames = Array.from({ length: 60 }, (_, i) => ({
      t: (i * 1000) / 24,
      key: i % 48 === 0,
      colour: Uint8Array.of(1, i),
      solid: Uint8Array.of(2, i),
    }));
    const pictures = readWebm(await webm({ w: 64, h: 64, fps: 24, frames }).bytes());
    expect(pictures.map(({ colour, solid }) => [...colour, ...solid])).toEqual(
      frames.map(({ colour, solid }) => [...colour, ...solid]),
    );
    pictures.forEach(({ t }, i) => expect(t).toBeCloseTo(i / 24, 2));
  });

  it('and says so when it is none', () => {
    const bytes = new Uint8Array(readFileSync(join(film, 'see-through.webm')));
    expect(readWebm(bytes).length).toBeGreaterThan(1);
    expect(() => readWebm(bytes.subarray(0, 400))).toThrow('damaged');
    expect(() => readWebm(new Uint8Array())).toThrow('Not such a film');
  });
});

describe('a film on a video', () => {
  const { prototype } = HTMLVideoElement;
  const come = async () => {
    vi.spyOn(prototype, 'load').mockImplementation(() => {});
    vi.spyOn(prototype, 'pause').mockImplementation(() => {});
    const player = new VideoPlayer();
    const open = player.open('wag.webm');
    player.element.dispatchEvent(new Event('loadeddata'));
    await open;
    return player;
  };
  afterEach(() => {
    vi.restoreAllMocks();
    delete prototype.requestVideoFrameCallback;
    delete prototype.cancelVideoFrameCallback;
  });

  it('owes nobody a picture when it goes: Firefox would draw nothing more', async () => {
    const waiting = new Map();
    let last = 0;
    prototype.requestVideoFrameCallback = (callback) => waiting.set(++last, callback) && last;
    prototype.cancelVideoFrameCallback = (call) => waiting.delete(call);
    const player = await come();
    const seen = vi.fn();
    player.next(seen);
    player.next(seen);
    waiting.get(1)(0, { mediaTime: 0.5 });
    waiting.delete(1);
    expect(seen).toHaveBeenCalledExactlyOnceWith(0.5);
    player.shut();
    expect(waiting.size).toBe(0);
    expect(player.isOpen).toBe(false);
  });

  it('says when the next picture is seen in a browser that does not tell', async () => {
    const player = await come();
    let time = 0;
    vi.spyOn(player.element, 'currentTime', 'get').mockImplementation(() => time);
    const [seen, late] = [vi.fn(), vi.fn()];
    player.next(seen);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(seen).not.toHaveBeenCalled();
    time = 0.04;
    await vi.waitFor(() => expect(seen).toHaveBeenCalledExactlyOnceWith(0.04));
    player.next(late);
    player.shut();
    time = 0.08;
    await new Promise((ok) => setTimeout(ok, 50));
    expect(late).not.toHaveBeenCalled();
  });
});

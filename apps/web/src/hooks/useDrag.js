import { useEffect, useRef } from 'react';

const STARTS = 6; // pixels: less than that is a click with an unsteady hand
const RUNS = 325; // milliseconds in which a row that was let go gets slower by two thirds
const RESTS = 0.02; // pixels in a millisecond

/**
 * Lets a mouse push a row sideways as a finger does: the row follows, runs on for a little, and what is under the pointer is
 * not clicked. Fingers and touchpads need nothing, that is what the browser does by itself.
 * @param {import('react').RefObject<HTMLElement>} row an element that scrolls sideways
 * @returns {() => void} stops a row that runs on
 */
export function useDrag(row) {
  const run = useRef(0);
  const stop = () => cancelAnimationFrame(run.current);

  useEffect(() => {
    const box = row.current;
    const calls = new AbortController();
    const on = (name, does, options) =>
      box.addEventListener(name, does, { signal: calls.signal, ...options });
    let hold = null; // where the mouse has taken hold of the row
    let isPushed = false;

    const runOn = (speed) => {
      let left = box.scrollLeft;
      let before = performance.now();
      const next = (now) => {
        const time = now - before;
        before = now;
        left += speed * time;
        speed *= Math.exp(-time / RUNS);
        box.scrollLeft = left;
        const isAtEnd = left < 0 || left > box.scrollWidth - box.clientWidth;
        if (Math.abs(speed) > RESTS && !isAtEnd) run.current = requestAnimationFrame(next);
      };
      run.current = requestAnimationFrame(next);
    };

    on('pointerdown', ({ pointerType, button, clientX: x, timeStamp: at }) => {
      cancelAnimationFrame(run.current);
      isPushed = false;
      hold = pointerType === 'mouse' && !button ? { from: x + box.scrollLeft, x, at } : null;
    });
    on('pointermove', ({ buttons, pointerId, clientX: x, timeStamp: at }) => {
      if (!buttons) hold = null; // let go somewhere else
      if (!hold) return;
      if (!isPushed) {
        if (Math.abs(x - hold.x) < STARTS) return;
        isPushed = true;
        box.setPointerCapture(pointerId);
        Object.assign(hold, { x, at, from: x + box.scrollLeft, speed: 0 });
      }
      box.scrollLeft = hold.from - x;
      const now = (hold.x - x) / Math.max(1, at - hold.at);
      Object.assign(hold, { x, at, speed: hold.speed * 0.4 + now * 0.6 });
    });
    on('pointerup', ({ timeStamp }) => {
      const isMoving = isPushed && timeStamp - hold.at < 60;
      const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (isMoving && !isStill) runOn(hold.speed);
      hold = null;
    });
    on('pointercancel', () => (hold = null));
    on('wheel', () => cancelAnimationFrame(run.current), { passive: true });
    on(
      'click',
      (event) => {
        if (isPushed) event.stopPropagation();
        isPushed = false;
      },
      { capture: true },
    );
    return () => {
      calls.abort();
      cancelAnimationFrame(run.current);
    };
  }, [row]);

  return stop;
}

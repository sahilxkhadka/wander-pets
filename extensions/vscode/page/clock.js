// One clock for everything that moves. What is due at about the same time happens together, so that it is drawn once.
export const BEAT = 1000 / 12;
const { min, max, ceil } = Math;
const now = () => performance.now();
const waiting = new Set();
let timer = 0;
let ringing = false;
let dirty = false; // something has to be painted
let draw = () => {};
let late = 0; // how often the clock has rung late
let rest = 0; // until when nothing moves here, because the computer has too much to do

/** The next moment on the common beat, not before this one. */
export const beat = (due, long = BEAT) => ceil(due / long - 0.01) * long;
/** Calls this once for everything that has changed at a moment. */
export const drawWith = (f) => {
  draw = f;
};
export function changed() {
  if (dirty) return;
  dirty = true;
  if (!ringing) queueMicrotask(paint);
}
function paint() {
  if (!dirty) return;
  dirty = false;
  draw();
}

async function ring() {
  const t = now();
  ringing = true;
  timer = 0;
  for (const w of [...waiting]) {
    if (w.due <= t + 4) {
      waiting.delete(w);
      late = t - w.due > 60 ? late + 1 : max(late - 0.25, 0);
      w.ok();
    }
  }
  if (late > 12) {
    late = 0;
    rest = t + 15_000;
  }
  for (let i = 0; i < 12; i++) await null; // whoever was waiting goes on first
  ringing = false;
  paint();
  set();
}
function set() {
  if (ringing) return;
  clearTimeout(timer);
  timer = 0;
  let due = Infinity;
  for (const w of waiting) due = min(due, w.due);
  if (due < Infinity) timer = setTimeout(ring, max(due - now(), 0));
}

/** Waits until then, or until somebody calls wake() on what it returns. */
export function until(due) {
  const w = { due };
  const p = new Promise((ok) => {
    w.ok = ok;
  });
  waiting.add(w);
  set();
  return {
    done: p,
    wake() {
      if (waiting.delete(w)) {
        w.ok();
        set();
      }
    },
  };
}
/** The computer has too much to do. For a moment nothing moves here then. */
export const busy = () => now() < rest;
/** Until when that goes on, or for ever if nothing keeps it. */
export const rested = () => (busy() ? rest + 50 : Infinity);

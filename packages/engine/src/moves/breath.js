/** A slow breath: seconds in and seconds out. The clip "calm" is filmed with it, so a guide and a dog can breathe together. */
export const CALM = { in: 4, out: 6 };

/** Where the breath is after t seconds: 0 empty, 1 full, and whether it is going in. */
export function breathAt({ in: a, out: b }, t) {
  const x = t % (a + b);
  const going = x < a;
  const k = going ? x / a : 1 - (x - a) / b;
  return { full: k * k * (3 - 2 * k), going };
}

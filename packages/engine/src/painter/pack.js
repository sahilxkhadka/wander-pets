// Pictures of few colours in as few bytes as possible, the way the pages use them, so that nothing has to be worked out
// there: for every row of every picture where something begins in it and how wide that is (two bytes each), then the
// numbers of the colours of all these pieces; first row of all pictures, second row of all pictures, and so on.

const { floor, max, min } = Math;

/** The smallest box around what is in these pictures: left, top, right, bottom. pictures: rows of numbers, 0 is nothing. */
export function boxOf(pictures, w, h) {
  let [l, t, r, b] = [w, h, 0, 0];
  for (const k of pictures) {
    for (let y = 0; y < h; y++) {
      const row = k.subarray(y * w, (y + 1) * w);
      const first = row.findIndex((c) => c > 0);
      if (first < 0) continue;
      l = min(l, first);
      r = max(r, row.findLastIndex((c) => c > 0) + 1);
      t = min(t, y);
      b = max(b, y + 1);
    }
  }
  return [l, t, r, b];
}

/** Puts pictures of w times h pixels into one row of bytes; only what is in the box. */
export function pack(pictures, w, [l, t, r, b]) {
  const n = pictures.length;
  const rows = new Uint16Array((b - t) * n * 2);
  const pieces = [];
  let many = rows.byteLength;
  for (let y = t; y < b; y++) {
    pictures.forEach((k, i) => {
      const row = k.subarray(y * w + l, y * w + r);
      const first = row.findIndex((c) => c > 0);
      if (first < 0) return;
      const piece = row.subarray(first, row.findLastIndex((c) => c > 0) + 1);
      rows.set([first, piece.length], ((y - t) * n + i) * 2);
      pieces.push(piece);
      many += piece.length;
    });
  }
  const out = new Uint8Array(many);
  out.set(new Uint8Array(rows.buffer));
  let at = rows.byteLength;
  for (const piece of pieces) {
    out.set(piece, at);
    at += piece.length;
  }
  return out;
}

/** The pictures again, one after the other. n: how many; w, h: of the box. */
export function unpack(bytes, { n, w, h }) {
  const rows = new Uint16Array(bytes.slice(0, n * h * 4).buffer);
  const pictures = Array.from({ length: n }, () => new Uint8Array(w * h));
  let at = rows.byteLength;
  for (let i = 0; i < n * h; i++) {
    const [first, many] = [rows[i * 2], rows[i * 2 + 1]];
    pictures[i % n].set(bytes.subarray(at, at + many), floor(i / n) * w + first);
    at += many;
  }
  return pictures;
}

/** Fewer bytes, as a page can unpack them by itself. */
export async function squeeze(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

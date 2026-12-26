// Reads a video file that one can see through: every VP9 picture, and the second picture beside it that says how solid each
// point is. Only what the films of the dogs need of the format; studio/webm.js writes the same.
// https://www.matroska.org/technical/elements.html

const CLUSTER = 0x1f43b675;
const TIME = 0xe7; // of a cluster
const BLOCK = 0xa1;
const SOLID = 0xa5; // the second picture of a block
const HOLDS = new Set([0x18538067, CLUSTER, 0xa0, 0x75a1, 0xa6]); // segment, cluster, block group, additions, one of them

/** Does this VP9 picture need none before it? Its first byte says so: mark, profile, whether it repeats one, kind. */
export const isKey = (picture) => (picture[0] & 0b1100) === 0;

/**
 * @param {Uint8Array} bytes the file
 * @returns {{ t: number, colour: Uint8Array, solid: Uint8Array }[]} its pictures. t: when each is shown, in seconds
 */
export function readWebm(bytes) {
  const pictures = [];
  let clusterAt = 0; // milliseconds

  /** A number that says in its first byte how long it is. */
  const numberAt = (at, isId) => {
    const long = Math.clz32(bytes[at]) - 23;
    let value = isId ? bytes[at] : bytes[at] & (0xff >> long);
    let isOpen = value === 0xff >> long; // all ones: the length was not known when it was written
    for (let i = 1; i < long; i++) {
      value = value * 256 + bytes[at + i];
      isOpen &&= bytes[at + i] === 0xff;
    }
    return { value, isOpen, end: at + long };
  };

  const read = (from, to) => {
    let at = from;
    while (at < to) {
      const id = numberAt(at, true);
      const size = numberAt(id.end);
      const start = size.end;
      const end = size.isOpen ? to : start + size.value;
      if (!(end <= to)) throw Error('A film is damaged.');
      if (id.value === CLUSTER) clusterAt = 0;
      if (HOLDS.has(id.value)) {
        read(start, end);
      } else if (id.value === TIME) {
        clusterAt = bytes.subarray(start, end).reduce((sum, byte) => sum * 256 + byte, 0);
      } else if (id.value === BLOCK) {
        const { end: head } = numberAt(start); // the number of the track, then two bytes of time and one of flags
        const after = ((bytes[head] << 24) >> 16) | bytes[head + 1];
        const colour = bytes.subarray(head + 3, end);
        pictures.push({ t: (clusterAt + after) / 1000, colour, solid: null });
      } else if (id.value === SOLID && pictures.length) {
        pictures.at(-1).solid = bytes.subarray(start, end);
      }
      at = end;
    }
  };
  read(0, bytes.length);
  if (!pictures.length || pictures.some(({ solid }) => !solid)) throw Error('Not such a film.');
  return pictures;
}

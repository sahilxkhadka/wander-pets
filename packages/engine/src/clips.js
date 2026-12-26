// What a dog made of clips can do: short clips that start and end in one of four rests, so any two of them fit together.
export const RESTS = ['stand', 'sit', 'down', 'sleep'];

const stay = (rest, sec) => ({ from: rest, to: rest, ...(sec && { sec }) });

/** from and to: the rest before and after; sec: so long is it, if that does not depend on what the dog does. */
export const CLIPS = {
  // waiting
  stand: stay('stand', 5),
  sit: stay('sit', 6),
  down: stay('down', 6),
  sleep: stay('sleep', 11),
  // from one rest to another
  'stand-sit': { from: 'stand', to: 'sit' },
  'sit-down': { from: 'sit', to: 'down' },
  'down-sit': { from: 'down', to: 'sit' },
  'sit-stand': { from: 'sit', to: 'stand' },
  'down-sleep': { from: 'down', to: 'sleep' },
  'sleep-down': { from: 'sleep', to: 'down' },
  // tricks
  wag: stay('stand'),
  wave: stay('sit'),
  spin: stay('stand'),
  five: stay('sit'),
  roll: { from: 'down', to: 'sit' },
  dead: { from: 'down', to: 'sit' },
  belly: { from: 'down', to: 'sit' },
  beg: stay('sit'),
  bow: stay('stand'),
  jump: stay('stand'),
  tilt: stay('sit'),
  shake: stay('stand'),
  walk: stay('stand'),
  run: stay('stand'),
  // and the rest of its day
  pet: stay('sit'),
  treat: stay('sit'),
  drink: stay('stand'),
  gaze: stay('sit'),
  calm: stay('down', 10),
};
/** The clips to play, one after the other, to get from one rest to another. */
export function way(from, to) {
  const a = RESTS.indexOf(from);
  const b = RESTS.indexOf(to);
  const out = [];
  const d = Math.sign(b - a);
  for (let i = a; i !== b; i += d) out.push(`${RESTS[i]}-${RESTS[i + d]}`);
  return out;
}
/** How many pictures each clip has, more or less, because the steps of a dog depend on its size. They stand in the order in
    which a home-made dog is painted: those first that it needs most. */
// prettier-ignore
export const PICTURES = {
  stand: 60, wag: 99, 'stand-sit': 35, 'sit-stand': 31, sit: 72, pet: 85, tilt: 92, wave: 108, spin: 125,
  down: 72, 'sit-down': 36, 'down-sit': 36, jump: 70, five: 73, shake: 72, bow: 93, beg: 112,
  sleep: 88, 'down-sleep': 198, 'sleep-down': 52, treat: 113, roll: 212, walk: 202, run: 136, gaze: 136,
  drink: 208, belly: 173, dead: 185, calm: 120,
};

// How the pictures are measured: one unit is as wide as the distance to the camera. Every dog is seen from the same spot in a
// place, so any dog fits any still picture of that place.
/** What the still picture of a place shows, in units. */
export const SPAN = { x: [-0.9, 0.9], y: [-0.5, 0.5] };
/** How far to the right of the middle of that picture the dog stands. */
export const SPOT = { snow: 0.16, meadow: 0, woods: 0.03, room: -0.1, beach: 0 };
/** How the camera of a page looks at a dog there: how close it is, how high it looks, and at which spot the dog is. */
export const cameraIn = (place) => ({ zoom: 1.15, y: 0.016, shift: SPOT[place] });

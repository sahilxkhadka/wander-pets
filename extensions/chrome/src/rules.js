// Everything the extension remembers, and the rules for how it changes. No browser calls in here, so the same rules run in
// the background worker, in the panel and in the tests.

export const MINUTE = 60_000;

export const LIMITS = {
  focus: [1, 180],
  rest: [1, 60],
  long: [1, 90],
  every: [2, 8],
  volume: [0, 100],
};

/** How often each reminder can come, in minutes. */
export const REMINDERS = {
  eyes: [10, 15, 20, 30, 45, 60],
  water: [30, 45, 60, 90, 120],
  stand: [30, 45, 60, 90, 120],
};

export const MOST_DOGS = 12;
const MOST_TASKS = 200;
const MOST_DAYS = 400;
const KINDS = ['auto', 'film', 'pixel', 'drawn', 'live'];
const QUALITIES = ['auto', 'light', 'full'];
const SCHEMES = ['system', 'light', 'dark'];
const DEEDS = ['water', 'stretch', 'breathe', 'eyes'];

export const fresh = () => ({
  v: 1,
  settings: {
    focus: 25,
    rest: 5,
    long: 15,
    every: 4, // rounds until the long break
    autoRest: true,
    autoFocus: false,
    hold: true, // reminders wait for the break
    chime: true,
    kind: 'auto', // the look of the dog
    quality: 'auto',
    scheme: 'system', // the colours of the panel
    paint: true, // dogs somebody has made are painted now, and not later
    volume: 60,
  },
  dog: 'shadow',
  timer: {
    phase: 'idle', // or focus, or rest
    next: 'focus',
    endAt: 0,
    left: 0,
    total: 0,
    round: 0,
    running: false,
    long: false,
    extra: false, // five more minutes, which belong to the round before
    task: null,
  },
  tasks: [],
  log: {}, // what was done, by day
  treats: 3,
  remind: {
    eyes: { on: false, every: 20, at: 0 },
    water: { on: false, every: 60, at: 0 },
    stand: { on: false, every: 60, at: 0 },
  },
  held: {}, // reminders that wait for the break
  own: [], // dogs somebody has made
});

const isObject = (value) => value !== null && typeof value === 'object';

/** Fill in anything a stored state is missing, so that an update of the extension never trips over old data. */
export function upgrade(old) {
  const state = fresh();
  if (!isObject(old)) return state;
  for (const part of ['settings', 'timer', 'log', 'held']) {
    if (isObject(old[part])) Object.assign(state[part], old[part]);
  }
  for (const what in state.remind) Object.assign(state.remind[what], old.remind?.[what]);
  for (const part of ['tasks', 'own']) if (Array.isArray(old[part])) state[part] = old[part];
  if (typeof old.dog === 'string') state.dog = old.dog;
  if (Number.isFinite(old.treats)) state.treats = Math.max(0, Math.trunc(old.treats));
  return state;
}

// ---- Days

const twoDigits = (n) => String(n).padStart(2, '0');

export function dayKey(time) {
  const date = new Date(time);
  return [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join('-');
}

/** The last n calendar days, oldest first. Goes by the calendar, so clock changes do not skip a day. */
export function lastDays(now, n) {
  const today = new Date(now);
  const daysAgo = (days) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() - days, 12).getTime();
  return Array.from({ length: n }, (_, i) => dayKey(daysAgo(n - 1 - i)));
}

const BLANK = { focus: 0, done: 0, tasks: 0, water: 0, stretch: 0, breathe: 0, eyes: 0, treats: 0 };

export const dayOf = (state, key) => ({ ...BLANK, ...state.log[key] });

/** Days in a row with a finished focus round. Today counts once it has one, but does not break the row before that. */
export function streak(state, now) {
  const isGood = (day) => dayOf(state, day).done > 0;
  const [today, ...before] = lastDays(now, MOST_DAYS).reverse();
  const end = before.findIndex((day) => !isGood(day));
  return (end < 0 ? before.length : end) + (isGood(today) ? 1 : 0);
}

function note(state, now, what, n = 1) {
  const key = dayKey(now);
  const day = dayOf(state, key);
  day[what] = Math.max(0, Math.round((day[what] + n) * 10) / 10);
  state.log[key] = day;
  const days = Object.keys(state.log).sort();
  for (const old of days.slice(0, Math.max(0, days.length - MOST_DAYS))) delete state.log[old];
}

// ---- The timer

/** How many minutes a phase takes. */
export function lengthOf({ settings }, phase, long) {
  if (phase !== 'rest') return settings.focus;
  return long ? settings.long : settings.rest;
}

/** What is left, in milliseconds. Before the start that is all of it. */
export function timeLeft(state, now) {
  const { timer } = state;
  if (timer.phase === 'idle') return lengthOf(state, timer.next, timer.long) * MINUTE;
  return timer.running ? Math.max(0, timer.endAt - now) : timer.left;
}

const focusedFor = (state, now) => Math.max(0, state.timer.total - timeLeft(state, now)) / MINUTE;

function begin(state, phase, now) {
  const long = phase === 'rest' && state.timer.long;
  const total = lengthOf(state, phase, long) * MINUTE;
  Object.assign(state.timer, {
    phase,
    long,
    total,
    left: total,
    endAt: now + total,
    running: true,
    extra: false,
  });
  const { stand } = state.remind;
  if (phase === 'rest' && stand.on) stand.at = now + stand.every * MINUTE; // the break is the time to stand up
}

function halt(state, next) {
  Object.assign(state.timer, {
    phase: 'idle',
    next,
    running: false,
    endAt: 0,
    left: 0,
    total: 0,
    long: next === 'rest' && state.timer.long,
  });
}

/** The reminders that waited for the end of the round. Gives what to add to the message about the break. */
function releaseHeld(state, now) {
  const held = Object.keys(state.held).filter((what) => state.held[what]);
  for (const what of Object.keys(state.held)) {
    const reminder = state.remind[what];
    if (reminder?.on) reminder.at = now + reminder.every * MINUTE;
  }
  state.held = {};
  return held.includes('water') ? ' Get some water too.' : '';
}

const minutes = (n) => (n === 1 ? '1 minute' : `${n} minutes`);

/** The clock ran out. */
function ring(state, now, name, tell) {
  const { timer, settings } = state;
  const isLate = now - timer.endAt > 10 * MINUTE; // the computer was asleep

  if (timer.phase === 'focus') {
    const length = Math.round(timer.total / MINUTE);
    note(state, timer.endAt, 'focus', length);
    if (!timer.extra) {
      note(state, timer.endAt, 'done');
      state.treats++;
    }
    timer.round++;
    timer.long = timer.round % settings.every === 0;
    const more = releaseHeld(state, now);
    const pause = minutes(lengthOf(state, 'rest', timer.long));
    if (settings.autoRest && !isLate) {
      begin(state, 'rest', now);
      tell(
        'rest',
        `Time for a break of ${pause}`,
        `You focused for ${minutes(length)}. Stand up and stretch with ${name}.${more}`,
        ['Skip the break'],
      );
      return;
    }
    halt(state, 'rest');
    if (isLate) return;
    tell(
      'rest',
      'Time for a break',
      `You focused for ${minutes(length)}. ${name} is ready to stretch.${more}`,
      [`Break for ${pause}`, '5 more minutes'],
    );
    return;
  }

  if (settings.autoFocus && !isLate) {
    begin(state, 'focus', now);
    tell(
      'focus',
      `Back to focus for ${minutes(settings.focus)}`,
      `The break is over. ${name} lies down beside you.`,
    );
    return;
  }
  halt(state, 'focus');
  if (isLate) return;
  tell('ready', 'The break is over', `${name} is ready for the next round when you are.`, [
    'Start focus',
    '5 more minutes',
  ]);
}

// ---- Reminders

/** The time of a reminder has come. isAway: nobody is at the computer. */
function nudge(state, what, isAway, now, name, tell) {
  const { timer, settings } = state;
  const reminder = state.remind[what];
  if (!reminder?.on || now < reminder.at - 1500) return;
  const isLate = now - reminder.at > 5 * MINUTE;
  reminder.at = now + reminder.every * MINUTE;
  if (isLate || isAway) return;
  if (timer.phase === 'rest' && what === 'stand') return;
  if (timer.phase === 'focus' && timer.running && settings.hold && what !== 'eyes') {
    state.held[what] = true;
    return;
  }
  if (what === 'eyes') {
    tell(
      'eyes',
      'Rest your eyes for 20 seconds',
      'Look at something about 6 metres (20 feet) away.',
    );
  }
  if (what === 'water') {
    tell('water', 'Time for some water', `${name} is having a drink too.`, ['I had some']);
  }
  if (what === 'stand') {
    tell('stand', 'Stand up for a minute', `Stretch your legs. ${name} will join in.`);
  }
}

function setReminder(state, { what, every, on }, now) {
  const reminder = state.remind[what];
  if (!reminder) return;
  if (REMINDERS[what].includes(every)) reminder.every = every;
  if (typeof on === 'boolean') reminder.on = on;
  reminder.at = reminder.on ? now + reminder.every * MINUTE : 0;
  if (!reminder.on) delete state.held[what];
}

// ---- Settings

function set(settings, key, value) {
  if (key in LIMITS) {
    const [least, most] = LIMITS[key];
    if (Number.isFinite(value)) settings[key] = Math.min(most, Math.max(least, Math.round(value)));
  } else if (key === 'kind') {
    if (KINDS.includes(value)) settings.kind = value;
  } else if (key === 'scheme') {
    if (SCHEMES.includes(value)) settings.scheme = value;
  } else if (key === 'quality') {
    if (QUALITIES.includes(value)) settings.quality = value;
  } else if (typeof settings[key] === 'boolean') {
    settings[key] = !!value;
  }
}

// ---- One change

const toText = (text) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);

const newId = (now) => `t${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** What can happen. Each changes the state it is given; tell() puts up a notification. */
const CHANGES = {
  start(state, { phase, task }, { now }) {
    const { timer } = state;
    if (phase !== 'rest' && phase !== 'focus') phase = timer.next;
    if (task !== undefined) CHANGES['task.focus'](state, { id: task });
    if (phase === 'rest' && timer.phase === 'idle' && timer.next !== 'rest') timer.long = false;
    begin(state, phase, now);
  },
  pause({ timer }, _, { now }) {
    if (timer.phase === 'idle' || !timer.running) return;
    timer.left = Math.max(1000, timer.endAt - now);
    timer.running = false;
    timer.endAt = 0;
  },
  resume({ timer }, _, { now }) {
    if (timer.phase === 'idle' || timer.running) return;
    timer.endAt = now + timer.left;
    timer.running = true;
  },
  /** A few more minutes. */
  more({ timer }, { min }) {
    if (timer.phase === 'idle') return;
    const add = Math.min(60, Math.max(1, Math.trunc(min) || 1)) * MINUTE;
    timer.total += add;
    timer.left += add;
    if (timer.running) timer.endAt += add;
  },
  /** Give up the round or the break. The minutes already done still count. */
  stop(state, _, { now }) {
    const done = Math.floor(focusedFor(state, now));
    if (state.timer.phase === 'focus' && done >= 1) note(state, now, 'focus', done);
    releaseHeld(state, now);
    halt(state, 'focus');
  },
  due(state, _, { now, name, tell }) {
    const { timer } = state;
    if (timer.phase !== 'idle' && timer.running && now >= timer.endAt - 1500) {
      ring(state, now, name, tell);
    }
  },
  /** "5 more minutes" after the bell: go back to what was running. */
  again({ timer }, { phase }, { now }) {
    if (timer.phase !== 'idle') return;
    const isFocus = phase !== 'rest';
    const total = 5 * MINUTE;
    Object.assign(timer, {
      phase: isFocus ? 'focus' : 'rest',
      total,
      left: total,
      endAt: now + total,
      running: true,
      extra: isFocus,
      round: isFocus ? Math.max(0, timer.round - 1) : timer.round,
    });
  },

  'task.add'(state, { id, text }, { now }) {
    text = toText(text);
    if (!text || state.tasks.length >= MOST_TASKS) return;
    state.tasks.push({ id: id ?? newId(now), text, done: false, at: now });
  },
  'task.edit'(state, { id, text }) {
    const task = state.tasks.find((t) => t.id === id);
    text = toText(text);
    if (task && text) task.text = text;
  },
  'task.toggle'(state, { id }, { now }) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    task.done = !task.done;
    if (!task.done) {
      note(state, task.doneAt ?? now, 'tasks', -1);
      delete task.doneAt;
      return;
    }
    task.doneAt = now;
    if (!task.paid) {
      task.paid = true; // a treat for each task, however often it is ticked off
      state.treats++;
    }
    note(state, now, 'tasks');
    if (state.timer.task === id) state.timer.task = null;
  },
  'task.remove'(state, { id }) {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    if (state.timer.task === id) state.timer.task = null;
  },
  'task.clear'(state) {
    state.tasks = state.tasks.filter((t) => !t.done);
  },
  /** What the round is for, or anything else for nothing in particular. */
  'task.focus'(state, { id }) {
    state.timer.task = state.tasks.some((t) => t.id === id && !t.done) ? id : null;
  },

  treat(state, _, { now }) {
    if (state.treats < 1) return;
    state.treats--;
    note(state, now, 'treats');
  },
  /** Somebody had water, stretched, breathed or rested their eyes. */
  did(state, { what }, { now }) {
    if (!DEEDS.includes(what)) return;
    note(state, now, what);
    const reminder = state.remind[{ water: 'water', stretch: 'stand', eyes: 'eyes' }[what]];
    if (reminder?.on) reminder.at = now + reminder.every * MINUTE;
  },
  'undo.water'(state, _, { now }) {
    note(state, now, 'water', -1);
  },
  remind(state, action, { now }) {
    setReminder(state, action, now);
  },
  nudge(state, { what, away }, { now, name, tell }) {
    nudge(state, what, away, now, name, tell);
  },

  settings({ settings }, { set: values = {} }) {
    for (const [key, value] of Object.entries(values)) set(settings, key, value);
  },
  dog(state, { id }) {
    if (typeof id === 'string') state.dog = id;
  },
  /** A dog somebody made. The panel has checked it with clean(). */
  'own.save'(state, { dog }) {
    if (!dog?.id) return;
    const at = state.own.findIndex((d) => d.id === dog.id);
    if (at >= 0) state.own[at] = dog;
    else if (state.own.length < MOST_DOGS) state.own.push(dog);
    else return;
    state.dog = dog.id;
  },
  'own.remove'(state, { id }) {
    state.own = state.own.filter((d) => d.id !== id);
    if (state.dog === id) state.dog = 'shadow';
  },

  /** The browser started again, or the extension was updated. */
  wake(state, _, { now }) {
    for (const reminder of Object.values(state.remind)) {
      const isLost = !reminder.at || now - reminder.at > 5 * MINUTE;
      if (reminder.on && isLost) reminder.at = now + reminder.every * MINUTE;
    }
  },
  erase(state) {
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh());
  },
};

/**
 * One change.
 * @param {object} old the state, which is not touched
 * @param {{ do: string }} action what happened, with the name of one of the CHANGES
 * @param {number} now
 * @param {string} [name] the name of the dog, for the messages
 * @returns {{ state: object, say: { event: string, title: string, message: string, buttons: string[] }[] }} the new state,
 *   and what to tell the person
 */
export function step(old, action, now, name = 'Your dog') {
  const state = structuredClone(old);
  const say = [];
  const tell = (event, title, message, buttons = []) =>
    say.push({ event, title, message, buttons });
  if (Object.hasOwn(CHANGES, action.do)) CHANGES[action.do](state, action, { now, name, tell });
  return { state, say };
}

// ---- What the background worker needs to know

/** When it has to wake up again. */
export function alarmsOf(state, now) {
  const { timer } = state;
  const at = {};
  if (timer.phase !== 'idle' && timer.running) {
    at.timer = timer.endAt;
    at.badge = now + ((timer.endAt - now) % MINUTE || MINUTE) + 200; // the number on the icon changes on the minute
  }
  for (const [what, reminder] of Object.entries(state.remind)) {
    if (reminder.on) at[what] = reminder.at;
  }
  return at;
}

/** The little number on the toolbar icon. */
export function badgeOf(state, now) {
  const { phase, next, running } = state.timer;
  if (phase === 'idle') {
    return next === 'rest' ? { text: '!', phase: 'rest' } : { text: '', phase: 'idle' };
  }
  const left = Math.ceil(timeLeft(state, now) / MINUTE);
  return { text: running ? String(left) : 'II', phase };
}

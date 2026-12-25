// The part that keeps going when the panel is closed: it owns the saved state, wakes up for the timer and the reminders, and
// shows notifications. Every change goes through here, one at a time.
import { DOGS } from '@wander-pets/engine';
import { alarmsOf, badgeOf, step, upgrade } from './rules.js';
import { nameOf } from './words.js';

const COLOURS = { focus: '#3f6b2c', rest: '#a34a1c', idle: '#555555' };
const complain = (error) => console.error('Wander Pets:', error);

let queue = Promise.resolve();
let lastWindow = null;
let soon = 0;

const load = async () => upgrade((await chrome.storage.local.get('state')).state);

/** Changes queue up, so that none of them is lost. */
function inTurn(job) {
  const done = queue.then(job);
  queue = done.catch(complain);
  return done;
}

/** Make a change, save it, set the next alarms and tell the person. */
const act = (action) =>
  inTurn(async () => {
    const old = await load();
    const now = Date.now();
    if (action.do === 'nudge') action = { ...action, away: await isNobodyThere() };
    const { state, say } = step(old, action, now, nameOf(old));
    await chrome.storage.local.set({ state });
    if (action.do === 'erase') await chrome.storage.local.remove('faces');
    await arm(state, now);
    for (const message of say) await notify(message, state);
    return state;
  });

const isNobodyThere = async () => (await chrome.idle.queryState(120)) !== 'active';

async function arm(state, now) {
  const wanted = alarmsOf(state, now);
  for (const { name } of await chrome.alarms.getAll()) {
    if (!(name in wanted)) await chrome.alarms.clear(name);
  }
  for (const [name, at] of Object.entries(wanted)) {
    await chrome.alarms.create(name, { when: Math.max(at, now + 50) });
  }
  // Chrome may hold back an alarm that is less than half a minute away.
  clearTimeout(soon);
  if (wanted.timer - now < 31_000) {
    soon = setTimeout(() => act({ do: 'due' }), Math.max(0, wanted.timer - now) + 20);
  }
  await showBadge(state, now);
}

async function showBadge(state, now) {
  const { text, phase } = badgeOf(state, now);
  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({ color: COLOURS[phase] });
  await chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
  await chrome.action.setTitle({ title: titleOf(text, phase) });
}

function titleOf(text, phase) {
  if (phase === 'idle') return 'Wander Pets';
  if (text === '!') return 'Wander Pets: time for a break';
  const doing = phase === 'focus' ? 'focusing' : 'on a break';
  return `Wander Pets: ${doing}, ${text === 'II' ? 'paused' : `${text} min left`}`;
}

async function notify({ event, title, message, buttons }, state) {
  chrome.runtime.sendMessage({ event }).catch(() => {}); // an open panel lets the dog act it out
  const { faces = {} } = await chrome.storage.local.get('faces');
  const anyDog = chrome.runtime.getURL('icons/128.png');
  const face = Object.hasOwn(DOGS, state.dog)
    ? chrome.runtime.getURL(`icons/${state.dog}.png`)
    : faces[state.dog];
  const create = (iconUrl) =>
    chrome.notifications.create(event, {
      type: 'basic',
      iconUrl,
      title,
      message,
      buttons: buttons.map((text) => ({ title: text })),
      priority: 1,
      silent: !state.settings.chime,
    });
  await create(face ?? anyDog)
    .catch(() => create(anyDog))
    .catch(complain);
}

// ---- Waking up

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await act({ do: 'wake' });
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
});

chrome.runtime.onStartup.addListener(() => {
  act({ do: 'wake' });
  act({ do: 'due' });
});

chrome.alarms.onAlarm.addListener(({ name }) => {
  if (name === 'timer') return act({ do: 'due' });
  if (name === 'badge') return inTurn(async () => arm(await load(), Date.now()));
  return act({ do: 'nudge', what: name });
});

// ---- The panel, the icon and the keyboard

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(complain);

chrome.windows.onFocusChanged.addListener((id) => {
  if (id !== chrome.windows.WINDOW_ID_NONE) lastWindow = id;
});
chrome.windows
  .getLastFocused()
  .then(({ id }) => {
    lastWindow ??= id;
  })
  .catch(() => {}); // there is no window yet

chrome.runtime.onMessage.addListener((action, sender, reply) => {
  if (sender.id !== chrome.runtime.id || typeof action?.do !== 'string') return;
  if (action.do === 'test') {
    void showTest();
    return;
  }
  act(action).then(
    (state) => reply({ state }),
    (error) => reply({ error: String(error) }),
  );
  return true; // the answer comes later
});

async function showTest() {
  const state = await load();
  const message = `${nameOf(state)} will tell you when it is time for a break.`;
  await notify({ event: 'test', title: 'Notifications work', message, buttons: [] }, state);
}

chrome.commands.onCommand.addListener(async (name) => {
  if (name !== 'start-pause') return;
  const { timer } = await load();
  if (timer.phase === 'idle') act({ do: 'start' });
  else act({ do: timer.running ? 'pause' : 'resume' });
});

// ---- Notifications

const GUIDE_FOR = { rest: 'stretch', stand: 'stretch', eyes: 'eyes', water: 'water' };

chrome.notifications.onClicked.addListener((id) => {
  // Chrome only opens the panel straight after a click, so nothing may be waited for first.
  if (lastWindow !== null) chrome.sidePanel.open({ windowId: lastWindow }).catch(() => {});
  if (id in GUIDE_FOR) {
    chrome.storage.session.set({ show: { what: GUIDE_FOR[id], at: Date.now() } });
  }
  chrome.notifications.clear(id);
});

chrome.notifications.onButtonClicked.addListener(async (id, button) => {
  chrome.notifications.clear(id);
  const isFirst = button === 0;
  if (id === 'water') return act({ do: 'did', what: 'water' });
  if (id === 'ready') {
    return act(isFirst ? { do: 'start', phase: 'focus' } : { do: 'again', phase: 'rest' });
  }
  if (id === 'rest') {
    const { timer } = await inTurn(load);
    if (timer.phase === 'rest') return act({ do: 'stop' });
    return act(isFirst ? { do: 'start', phase: 'rest' } : { do: 'again', phase: 'focus' });
  }
});

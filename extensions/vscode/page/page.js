// The page in the side bar: the dogs, what they have to say, and what can be clicked. A few minutes after the last sign of
// somebody the dog lies down and sleeps, and then nothing runs any more: a sleeping dog costs nothing.
import { Pack } from './pack.js';
import { ALBUM, SCENES } from './scenes.js';
import { Stage } from './stage.js';

const vscode = acquireVsCodeApi();
const { abs, floor, max, min } = Math;
const $ = (s) => document.querySelector(s);
const scene = $('#scene');
const stage = new Stage(scene, $('#dog'), $('#news'), {
  keep() {
    const d = pack.here;
    if (!d) return;
    vscode.setState({ dog: d.breed.id, rest: d.rest, x: d.x, face: d.face });
    if (due && !d.queue.length) feed(); // it had to come in first
  },
  fail(e) {
    console.error(e);
    scene.hidden = true; // without the dog there are only words
  },
});
const met = new Set();
const pack = new Pack(stage, document.body.dataset.dogs, vscode.getState(), (scene) => {
  lines(); // it may be another word
  if (!stage.there || met.has(scene) || !ALBUM.includes(scene)) return;
  met.add(scene);
  vscode.postMessage({ met: scene });
});
const fail = (e) => stage.fail(e);
let name = '';
let news = { is: 'quiet' };
let pals = [];
let due = false; // a bone is waiting for the dog to come

// ---- what the page says
const buttons = document.querySelectorAll('#acts button');
const DOES = {
  quiet: 'It rests.',
  running: 'It waits for the end of the command.',
  broken: 'It has found something broken.',
  fixed: 'It is happy.',
  tracking: 'It is tracking.',
  found: 'It has found the change.',
};
const STATE = { ask: 'needs you', done: 'is done', sorry: 'is stuck', rest: 'has stopped' };
const join = (parts, between) => parts.filter(Boolean).join(between);
const long = (s) => {
  if (s < 60) return `${s} s`;
  const minutes = floor(s / 60);
  return minutes < 60 ? `${minutes} min` : `${floor(minutes / 60)} h ${minutes % 60} min`;
};
/** What an agent does right now, as far as it is known. */
function doing({ id, what, job, word }) {
  if (what) return what;
  if (job === 'talk') return 'writes its answer';
  return (pack.wordOf(id) ?? word) ? '' : 'is thinking';
}
/** An agent in words, in two parts: "Swirling… reads cart.js", "Claude needs you: may it run npm test?", "Claude is
 * done npm test passes, 3 files changed, 4 min". many: there are several, so each begins with its name. */
function words(p, many) {
  const isOver = p.took !== undefined;
  const state = STATE[p.job];
  const says = pack.wordOf(p.id) ?? p.word;
  const word = !state && says ? `${says}…` : '';
  const rest = join(
    [
      state ? p.what : doing(p),
      p.helpers && !isOver && `${p.helpers} helper${p.helpers > 1 ? 's' : ''}`,
      p.where && `in ${p.where}`,
      isOver && p.took && long(p.took),
    ],
    ', ',
  );
  if (many) {
    return [p.title || p.who, join([state && rest ? `${state}:` : state || word, rest], ' ')];
  }
  return [state ? `${p.who} ${state}` : word || p.who, rest || p.title];
}
/** One line for each agent. Those that need somebody come first. */
function lines() {
  const many = pals.length > 1;
  const first = (p) => (p.job === 'ask' ? 0 : 1);
  const pack = $('#pack');
  pack.className = many ? 'many' : '';
  pack.replaceChildren(
    ...pals
      .toSorted((a, b) => first(a) - first(b))
      .map((p) => {
        const row = document.createElement('div');
        const b = document.createElement('b');
        const t = document.createElement('span');
        [b.textContent, t.textContent] = words(p, many);
        const all = words(p, false).filter((w) => w !== p.title);
        row.className = p.job;
        row.title = join([p.title, all.join(' ')], '\n');
        row.tabIndex = 0;
        row.setAttribute('role', 'button');
        row.dataset.id = p.id;
        row.append(b, t);
        return row;
      }),
  );
  document.body.classList.toggle('pack', pals.length > 0);
}
/** The line of the diary: the streak, and what was written today. */
function diary({ streak, today: { me, ai }, bones }) {
  const number = (n) => n.toLocaleString('en');
  // in pieces, so that a narrow view leaves out the last of them and cuts none in two
  const span = (text) => Object.assign(document.createElement('span'), { textContent: text });
  const lines = me + ai && [span(`${number(me + ai)} line${me + ai > 1 ? 's' : ''}`), ' ', 'today'];
  $('#diary').replaceChildren(
    ...[streak && [span(`${number(streak)}-day streak`), ' '], lines].filter(Boolean).flat(),
  );
  $('#diary').title =
    `${number(me)} lines by hand and ${number(ai)} by Claude today. Click to open the diary.`;
  const bone = $('#bone');
  bone.querySelector('i').textContent = `(${number(bones)})`;
  bone.hidden = !bones;
}
const label = () => {
  const p = pals[0];
  scene.setAttribute(
    'aria-label',
    `${name}, the dog. ${p ? $('#pack div').title.replaceAll('\n', ', ') : DOES[news.is]} Press Enter to pet it, an arrow to throw a ball.`,
  );
};
addEventListener('message', ({ data: m }) => {
  if ('there' in m) stage.front(m.there);
  if (m.stir) pack.stir();
  if (m.bone) feed();
  if ('day' in m) {
    if (m.day) diary(m.day);
    document.body.classList.toggle('day', !!m.day && $('#diary').textContent !== '');
  }
  if (m.dog) {
    name = m.name;
    if (m.motion) {
      const { quiet } = stage;
      Object.assign(stage, { motion: m.motion, moves: m.moves });
      if (quiet) stage.rouse();
    }
    if (m.look !== stage.look) {
      stage.look = m.look;
      stage.measure();
    }
    if (m.at) pack.settle(m.dog, m.at, m.pup);
    if (m.dog !== pack.id) pack.call(m.dog).catch(fail);
    label();
  }
  if (m.pack) {
    const was = pals;
    pals = m.pack;
    lines();
    label();
    pack.follow(pals);
    const p = pals.find((p) => p.job === 'ask' && was.find((q) => q.id === p.id)?.job !== 'ask');
    if (p) $('#aloud').textContent = words(p, false).join(': ');
  }
  if (!SCENES[m.is]?.idle) return;
  news = m;
  label();
  const title = $('#news b');
  title.textContent = m.title ?? '';
  title.tabIndex = m.fetch ? 0 : -1;
  if (m.fetch) title.setAttribute('role', 'link');
  else title.removeAttribute('role');
  $('#text').textContent =
    m.is === 'quiet'
      ? 'Nothing is broken. Run a test or a build, or let Claude Code do it, and I will keep an eye on it.'
      : (m.text ?? '');
  $('#more').textContent = m.more ?? '';
  $('#news').dataset.is = m.is;
  for (const b of buttons) b.hidden = !m[b.dataset.c];
  pack.tell(m);
});

// ---- what can be clicked
const pet = (d) => {
  pack.stir();
  if (d && d.scene !== SCENES.tracking && !(d.clip === 'pet' && d.at < 20) && d.clips.pet) {
    d.act(['pet']);
  } else if (d?.small) {
    d.act(['jump']);
  }
};
/** The dog with some of itself within three units of this place in the scene. */
function hit(u, v) {
  const { f } = stage;
  const m = 3 * f;
  u = floor(u * f);
  v = floor(v * f);
  return [...stage.dogs].reverse().find((d) => {
    const p = d.picture;
    if (!p) return false;
    for (let j = max(v - m - p.y, 0); j <= min(v + m - p.y, p.h - 1); j++) {
      for (let i = max(u - m - p.x, 0); i <= min(u + m - p.x, p.w - 1); i++) {
        if (p.grid[j * p.w + i]) return true;
      }
    }
    return false;
  });
}
/** A ball for this dog, unless it has one or has something better to do. */
const toss = (d, u, v) => {
  if (!d?.clips.trot || d.leaving || stage.quiet || d.scene === SCENES.tracking) return;
  pack.stir();
  if (!d.ball || d.ball.lies) d.fetch(u, v);
};
/** The bone comes flying from the side the dog looks at. */
function feed() {
  const d = pack.here;
  due = !d || d.leaving;
  if (due) return;
  if (stage.quiet) {
    d.lay('bone');
  } else if (d.ball?.thing) {
    d.more++;
  } else {
    // away from the other dogs, if there are some
    const outside = d.x < 0 ? -1 : 1;
    const side = stage.places > 1 ? outside : d.face;
    d.fetch(stage.W / 2 + d.x + side * 44, stage.H / 3, 'bone');
  }
}
// A click on a dog pets it, and one beside it throws a ball.
scene.addEventListener('click', (e) => {
  const r = scene.getBoundingClientRect();
  const u = (e.clientX - r.left) / stage.z;
  const v = (e.clientY - r.top) / stage.z;
  const d = hit(u, v);
  const far = (d) => abs(d.x + stage.W / 2 - u);
  if (d) {
    pet(d);
    return;
  }
  const [nearest] = stage.dogs
    .filter((d) => !d.small && !d.leaving)
    .sort((a, b) => far(a) - far(b));
  toss(nearest, u, v);
});
const keys = (f) => (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    f(e);
  }
};
scene.addEventListener(
  'keydown',
  keys(() => pet(pack.here)),
);
scene.addEventListener('keydown', (e) => {
  const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (side && pack.here) {
    e.preventDefault();
    toss(pack.here, stage.W / 2 + pack.here.x + side * 40, stage.H / 2);
  }
});
const ask = (e) => {
  const c = e.target.closest('[data-c]')?.dataset.c;
  if (c) vscode.postMessage({ do: c });
};
$('#acts').addEventListener('click', ask);
$('#day').addEventListener('click', ask);
// The place that broke is a link to it.
const there = () => {
  if (news.fetch) vscode.postMessage({ do: 'fetch' });
};
$('#news b').addEventListener('click', there);
$('#news b').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') there();
});
// A line leads to the terminal of its agent.
const go = (e) => {
  const id = e.target.closest('[data-id]')?.dataset.id;
  if (id) vscode.postMessage({ go: id });
};
$('#pack').addEventListener('click', go);
$('#pack').addEventListener('keydown', keys(go));
for (const b of buttons) b.hidden = true;
vscode.postMessage({ ready: true, less: stage.less.matches });
stage.less.addEventListener('change', () => {
  vscode.postMessage({ less: stage.less.matches });
  stage.rouse();
});

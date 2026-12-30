// The page of the diary. It has no script: it is made once when it is opened, and again when there are new numbers.
import { BADGES } from './badges';
import { type Book, type Day, dayOf, keyOf, REST, streaks } from './diary';
import { ALBUM, nameOf } from '../page/scenes.js';

const { max, ceil, floor, round } = Math;
const number = (n: number) => n.toLocaleString('en');
const some = (n: number, one: string, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
const long = (ms: number) => {
  const m = round(ms / 60_000);
  return m < 60 ? `${m} min` : `${floor(m / 60)} h ${m % 60} min`;
};
const safe = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const back = (from: Date, n: number) =>
  new Date(from.getFullYear(), from.getMonth(), from.getDate() - n, 12);
const say = (d: Date) =>
  d.toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' });
const tell = (when: Date, d: Day) =>
  `${say(when)}: ${number(d.me)} by hand, ${number(d.ai)} by Claude`;

/** The top of the axis: 1, 2 or 5 with noughts, not below this. */
function round125(n: number): number {
  const ten = 10 ** floor(Math.log10(max(n, 1)));
  return ten * (n <= ten ? 1 : n <= 2 * ten ? 2 : n <= 5 * ten ? 5 : 10);
}
/** A column that is round at the top and stands flat on the line. */
const column = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;

/** The lines of the last two weeks, by hand and by Claude, one upon the other. */
function weeks(b: Book, now: Date): string {
  const days = Array.from({ length: 14 }, (_, i) => back(now, 13 - i));
  const all = days.map((d) => dayOf(b, keyOf(d)));
  const top = max(round125(max(...all.map((d) => d.me + d.ai))), 10);
  const [L, H, STEP, W] = [44, 130, 42, 22];
  const high = (v: number) => (v ? max((v / top) * H, 2) : 0);
  const columns = all.map((d, i) => {
    const x = L + i * STEP + (STEP - W) / 2;
    const me = high(d.me);
    const ai = high(d.ai);
    const gap = me && ai ? 2 : 0;
    const r = (h: number) => Math.min(4, h);
    return [
      `<g><title>${tell(days[i], d)}</title><rect class="hit" x="${L + i * STEP}" y="0" width="${STEP}" height="${H + 32}"/>`,
      me && `<path class="me" d="${column(x, H + 8 - me, W, me, ai ? 0 : r(me))}"/>`,
      ai && `<path class="ai" d="${column(x, H + 8 - me - gap - ai, W, ai, r(ai))}"/>`,
      `<text x="${x + W / 2}" y="${H + 26}" class="day">${i === 13 ? 'today' : days[i].getDate()}</text></g>`,
    ]
      .filter(Boolean)
      .join('');
  });
  const lines = [0, top / 2, top].map((v) => {
    const y = H + 8 - (v / top) * H;
    return `<line x1="${L}" x2="${L + 14 * STEP}" y1="${y}" y2="${y}"/><text x="${L - 8}" y="${y + 4}" class="axis">${number(v)}</text>`;
  });
  const rows = all.map(
    (d, i) =>
      `<tr><th>${say(days[i])}</th><td>${number(d.me)}</td><td>${number(d.ai)}</td><td>${d.turns}</td><td>${long(d.ms)}</td></tr>`,
  );
  return `<section><h2>Lines in the last two weeks</h2>
<p class="key"><i class="me"></i>by hand <i class="ai"></i>by Claude</p>
<div class="scroll"><svg class="weeks" viewBox="0 0 ${L + 14 * STEP} ${H + 40}" role="img" aria-label="Lines per day in the last two weeks. The table below has the numbers.">${lines.join('')}${columns.join('')}</svg></div>
<details><summary>As a table</summary><table><tr><th>Day</th><th>By hand</th><th>By Claude</th><th>Turns</th><th>At work</th></tr>${rows.reverse().join('')}</table></details></section>`;
}

/** Half a year, a square for each day, a column for each week from Monday on. */
function year(b: Book, now: Date): string {
  const WEEKS = 26;
  const S = 14;
  const monday = (now.getDay() + 6) % 7;
  const first = (WEEKS - 1) * 7 + monday;
  const squares: string[] = [];
  const months: string[] = [];
  const all = Array.from({ length: first + 1 }, (_, i) => back(now, first - i));
  const lines = all.map((d) => dayOf(b, keyOf(d))).map((d) => d.me + d.ai);
  const most = max(...lines, 1);
  all.forEach((d, i) => {
    const x = 34 + floor(i / 7) * S;
    const y = 18 + (i % 7) * S;
    const day = dayOf(b, keyOf(d));
    const n = lines[i];
    // days on which an agent worked but nobody wrote a line count too
    const level = n ? ceil(Math.sqrt(n / most) * 4) : +(day.turns + day.passed + day.fixed > 0);
    squares.push(
      `<rect class="l${level}" x="${x}" y="${y}" width="12" height="12" rx="3"><title>${tell(d, day)}</title></rect>`,
    );
    if (d.getDate() <= 7 && i % 7 === 0) {
      months.push(`<text x="${x}" y="11">${d.toLocaleDateString('en', { month: 'short' })}</text>`);
    }
  });
  const names = ['Mon', '', 'Wed', '', 'Fri', '', '']
    .map((n, i) => n && `<text x="0" y="${28 + i * S}">${n}</text>`)
    .join('');
  return `<section><h2>Half a year</h2><svg class="year" viewBox="0 0 ${34 + WEEKS * S} ${18 + 7 * S}" role="img" aria-label="Days of work in the last half year">${months.join('')}${names}${squares.join('')}</svg></section>`;
}

const tile = (name: string, value: string, more: string) =>
  `<div><span>${name}</span><b>${value}</b><small>${more}</small></div>`;

/** source: the only place the page may load from. css, face: addresses. name: of the dog. */
export function bookPage(
  b: Book,
  { source, css, face, name }: { source: string; css: string; face?: string; name: string },
  now = new Date(),
): string {
  const { streak, best } = streaks(b, keyOf(now));
  const today = dayOf(b, keyOf(now));
  const sum = { me: 0, ai: 0, fixed: 0 };
  for (const k of Object.keys(b.days)) {
    const d = dayOf(b, k);
    sum.me += d.me;
    sum.ai += d.ai;
    sum.fixed += d.fixed;
  }
  const met = new Set(b.met);
  const album = ALBUM.map((s) =>
    met.has(s) ? `<li class="on">${nameOf(s)}</li>` : '<li aria-label="not seen yet">?</li>',
  );
  const badges = BADGES.map(({ id, name, how }) => {
    const on = b.won[id];
    const date =
      on &&
      new Date(`${on}T12:00:00`).toLocaleDateString('en', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    return `<li class="${on ? 'on' : ''}"><b>${name}</b><span>${how}</span><small>${date || 'not yet'}</small></li>`;
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${source} data:; style-src ${source}" />
<link rel="stylesheet" href="${css}" /><title>Diary</title></head>
<body><main>
<header>${face ? `<img src="${safe(face)}" alt="" />` : ''}<div><h1>${safe(name)}’s diary</h1>
<p>${some(sum.me, 'line')} by hand and ${number(sum.ai)} by Claude so far. ${some(b.bones, 'bone')} in the bowl.</p></div></header>
<div class="tiles">
${tile('Streak', some(streak, 'day'), best > streak ? `the longest was ${best}` : `up to ${REST} days off in a row are fine`)}
${tile('By hand today', number(today.me), today.me === 1 ? 'line' : 'lines')}
${tile('By Claude today', number(today.ai), today.ai === 1 ? 'line' : 'lines')}
${tile('Agents today', long(today.ms), some(today.turns, 'turn'))}
${tile('Fixed', number(sum.fixed), `${number(today.fixed)} today`)}
</div>
${weeks(b, now)}
${year(b, now)}
<section><h2>Badges <small>${BADGES.filter(({ id }) => b.won[id]).length} of ${BADGES.length}</small></h2><ul class="badges">${badges.join('')}</ul></section>
<section><h2>Scenes you have seen <small>${ALBUM.filter((s) => met.has(s)).length} of ${ALBUM.length}</small></h2>
<p>The dog has one for every word that Claude shows while it thinks. It appears here once you have seen it in the side bar.</p><ul class="album">${album.join('')}</ul></section>
<footer>A line counts when it is new in its file. Blank lines do not, and neither does moving a line in or out. By hand means saved in this editor. The diary holds only numbers and stays on this computer. To stop it, turn off the setting wanderPets.diary.</footer>
</main></body></html>`;
}

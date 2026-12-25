// The nose: finds the lines that broke in what a tool printed. No list of supported tools, only the
// handful of ways in which all of them write "this file, this line".

export interface Find {
  file: string;
  line: number;
  col: number;
  what: string;
}

export interface Ground {
  /** Where the command ran. */
  cwd: string;
  /** The file under this full path, if there is one and it is the person's own. Nothing for somebody else's code. */
  own(file: string): Promise<string | undefined>;
  /** Looks for files by the ends of their paths, for tools that print only that. Asked at most once. */
  search(endings: string[]): Promise<string[]>;
}

type Look = 'here' | 'back' | 'ahead';
interface Hit {
  at: number;
  path: string;
  line: number;
  col: number;
  what: string;
  look: Look;
  frame?: 'first' | 'last';
  weak?: boolean;
  file?: string;
}

const MANY = 40;
const PATH = String.raw`((?:[A-Za-z]:)?[^\s:'"()\[\]<>|*?]*[^\s:'"()\[\]<>|*?.\\/]\.[A-Za-z][A-Za-z0-9]{0,9})`;
const SPACED = String.raw`((?:[A-Za-z]:)?[^:"()\[\]<>|*?]+?\.[A-Za-z][A-Za-z0-9]{0,9})`;
const re = (s: string, flags = '') => new RegExp(s, flags);

const PY_FRAME = /^\s*File "(.+?)", line (\d+)/;
const URL = String.raw`(?:file:\/\/(?:\/(?=[A-Za-z]:))?)?`;
const JS_FRAME = re(
  String.raw`^\s*at (?:.*? ?\()?(?:async )?${URL}(?:webpack:\/\/\/?)?${SPACED}:(\d+):(\d+)\)?\s*(?:\{|$)`,
);
const JAVA_FRAME =
  /^\s*at (?:[\w.$/@-]+\/)?((?:[\w$]+\.)*)[\w$<>]+\.[\w$<>]+\(([\w$]+\.(?:java|kt|scala|groovy)):(\d+)\)/;
const GO_FRAME = /^\s+(\S+\.go):(\d+)(?: \+0x[0-9a-f]+)?$/;
const NET_FRAME = re(String.raw`^\s*at .+ in ${SPACED}:line (\d+)\s*$`);
const ARROW = re(String.raw`^\s*(?:-->|❯|╭─\[|┌─|→|➜)\s*${SPACED}:(\d+)(?::(\d+))?\]?`);
const PANIC = re(String.raw`panicked at (?:'.*', )?${PATH}:(\d+):(\d+)`);
const ROUND = re(
  String.raw`^\s*(?:\[[A-Z]+\]\s*)?${SPACED}\((\d+)(?:,(\d+))?(?:,\d+,\d+)?\)\s*:\s*(.*)$`,
);
const MAVEN = re(String.raw`^\[(ERROR|WARNING)\]\s+${SPACED}:\[(\d+),(\d+)\]\s*(.*)$`);
const PHP = re(String.raw`^(.*?) in ${SPACED}(?: on line |:)(\d+)\s*$`);
const SQUARE = re(String.raw`\[${PATH}:(\d+)\]:?\s*$`);
const PLAIN = re(
  String.raw`(?:^|[\s('"\[=])${URL}${PATH}:(\d+)(?::(\d+))?(?:-\d+)?(?=$|[\s:,)'"\]])[:,)'"\]]*\s*(?:[-–] )?(.*)$`,
);
const ALONE = /^(\S.*\.[A-Za-z][A-Za-z0-9]{0,9})$/;
const TABLE = /^\s+(\d+):(\d+)\s+(error|warning|✖|×|⚠)\s+(.*?)(?:\s{2,}\S+)?$/i;

const BROKEN =
  /^\s*(?:E\s{2,}\S|[×✕✖●]\s|(?:fatal |uncaught |unhandled )?(?:error|panic|fatal|exception|failure)\b|[\w$.:]*(?:Error|Exception|Failure|Panic)\b|assert)/i;
const VENDOR =
  /(?:^|[\\/])(?:node_modules|site-packages|dist-packages|\.cargo|\.rustup|\.yarn|\.pnp\.[cm]?js|bower_components|\.venv|venv|\.tox|Pods|\.gradle|\.m2)(?:[\\/]|$)|^node:|^internal[\\/]/;

/** Takes the colours out and lets a line that was written over start anew. */
export function plain(text: string): string {
  return text
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b[()][0-9A-Za-z]|\x1b[=>78DEHMc]|[\x00-\x08\x0e-\x1a]/g, '')
    .replace(/\r+\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2800-\u28ff]/g, '');
}

export async function sniff(output: string, ground: Ground): Promise<Find[]> {
  const lines = plain(output).split('\n');
  const hits = collect(lines);
  await settle(hits, ground);
  const out: (Find & { weak: boolean })[] = [];
  const seen = new Set<string>();
  for (const h of choose(hits, lines)) {
    const key = `${h.file}:${h.line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      file: h.file!,
      line: h.line,
      col: h.col,
      what: tidy(h.what || tell(lines, h)),
      weak: !!h.weak,
    });
    if (out.length >= MANY) break;
  }
  // what is broken comes before what is only a warning
  return [...out.filter((f) => !f.weak), ...out.filter((f) => f.weak)].map(
    ({ weak: _, ...f }) => f,
  );
}

/** What a line says about a place in the code: the path as it is printed, the line, the column if there is one, where the
 * message stands, and more. */
type Place = [path: string, line: string, col: string | undefined, look: Look, more?: Partial<Hit>];
type Shape = [RegExp, (m: RegExpExecArray, line: string) => Place | undefined];

/** The ways in which tools write "this file, this line". The first one that fits a line counts. */
const SHAPES: Shape[] = [
  [PY_FRAME, (m) => [m[1], m[2], undefined, 'ahead', { frame: 'last' }]],
  // com.shop.CartTest.adds(CartTest.java:12) is com/shop/CartTest.java
  [
    JAVA_FRAME,
    (m) => {
      const folders = m[1].split('.').slice(0, -1);
      return [[...folders, m[2]].join('/'), m[3], undefined, 'back', { frame: 'first' }];
    },
  ],
  [JS_FRAME, (m) => [m[1], m[2], m[3], 'back', { frame: 'first' }]],
  [NET_FRAME, (m) => [m[1], m[2], undefined, 'back', { frame: 'first' }]],
  [GO_FRAME, (m) => [m[1], m[2], undefined, 'back', { frame: 'first' }]],
  [ARROW, (m) => [m[1], m[2], m[3], 'back']],
  [PANIC, (m) => [m[1], m[2], m[3], 'ahead']],
  [MAVEN, (m) => [m[2], m[3], m[4], 'here', { what: m[5], weak: m[1] === 'WARNING' }]],
  [ROUND, (m) => [m[1], m[2], m[3], 'here', { what: m[4], weak: /^warning\b/i.test(m[4]) }]],
  [SQUARE, (m) => [m[1], m[2], undefined, 'ahead']],
  [
    PHP,
    (m) => {
      if (!/\.(php|phtml|inc)$/.test(m[2])) return undefined;
      const weak = /warning|notice|deprecated/i.test(m[1]) || /^\s*thrown/.test(m[1]);
      return [m[2], m[3], undefined, 'here', { what: m[1].replace(/^PHP\s+/, ''), weak }];
    },
  ],
  [PLAIN, plainPlace],
];

/** "src/cart.js:14:3: error …", and what is like it. */
function plainPlace(m: RegExpExecArray, line: string): Place | undefined {
  if (/^\s*(?:test at|from|in) /.test(line)) return undefined;
  const python = /\.py$/.test(m[1]);
  const rest = m[4].trim();
  const before = line.slice(0, m.index).trim();
  // one step on the way to the error, as pytest prints it
  if (/^in [\w<>.]+$/.test(rest) || (rest === '' && !before && python)) {
    return [m[1], m[2], m[3], 'ahead', { frame: 'last' }];
  }
  const weak = /^(?:warning|note|info|hint)\b/i.test(rest) || /^make(\[\d+\])?:/.test(line);
  // only the kind of the error stands here: what is wrong was said above
  if (/^\w*(?:Error|Exception)$/.test(rest)) return [m[1], m[2], m[3], 'back', { weak }];
  if (rest) return [m[1], m[2], m[3], 'here', { what: rest, weak }];
  return [m[1], m[2], m[3], 'ahead', { what: BROKEN.test(before) ? before : '', weak }];
}

function collect(lines: string[]): Hit[] {
  const hits: Hit[] = [];
  let under = ''; // the file name that heads a table, as ESLint writes it
  const add = (at: number, [file, line, col, look, more]: Place) => {
    if (hits.length >= 400) return;
    hits.push({ at, path: file.trim(), line: +line, col: +(col ?? 1), what: '', look, ...more });
  };
  lines.forEach((s, i) => {
    if (s.length < 4 || s.length > 1200) return;
    const row = under && TABLE.exec(s);
    if (row) {
      add(i, [under, row[1], row[2], 'here', { what: row[4], weak: /warn|⚠/i.test(row[3]) }]);
      return;
    }
    const alone = ALONE.test(s);
    if (!/\d/.test(s) && !alone) return;
    for (const [shape, read] of SHAPES) {
      const m = shape.exec(s);
      const place = m && read(m, s);
      if (place) {
        add(i, place);
        break;
      }
    }
    if (alone) under = s.trim();
    else if (!/^\s/.test(s)) under = '';
  });
  return hits;
}

/** Turns what was printed into real files, and drops everything that is not one of the person's own. */
async function settle(hits: Hit[], ground: Ground): Promise<void> {
  const files = new Map<string, string | undefined>();
  const windows = /^(?:[A-Za-z]:|\\\\)/.test(ground.cwd);
  for (const h of hits) if (files.size < 120 && !VENDOR.test(h.path)) files.set(h.path, undefined);
  const lost: string[] = [];
  await Promise.all(
    [...files.keys()].map(async (printed) => {
      for (const p of new Set([printed, web(printed)])) {
        // Git Bash writes C:\code as /c/code
        const here = windows ? p.replace(/^\/([A-Za-z])\//, '$1:/').replace(/\//g, '\\') : p;
        const absolute = /^(?:[\\/]|[A-Za-z]:[\\/])/.test(here);
        const file = await ground.own(absolute ? here : join(ground.cwd, here));
        if (file) {
          files.set(printed, file);
          return;
        }
      }
      if (!/^(?:[\\/]|[A-Za-z]:[\\/]|\.\.)/.test(printed)) lost.push(printed);
    }),
  );
  if (lost.length) {
    // Go and Java name a file without saying in which folder it is
    const end = (p: string) => p.replace(/^\.[\\/]/, '').replace(/\\/g, '/');
    const found = (await ground.search(lost.map(end))).filter((f) => !VENDOR.test(f));
    for (const p of lost) {
      const same = found.filter((f) => `/${f.replace(/\\/g, '/')}`.endsWith(`/${end(p)}`));
      if (same.length === 1 || (same.length > 1 && end(p).includes('/'))) files.set(p, same[0]);
    }
  }
  for (const h of hits) h.file = files.get(h.path);
}
/** Node writes the paths of modules the way the web does, with %20 for a space. */
const web = (p: string) => {
  if (!p.includes('%')) return p;
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
};

/** Of a stack of calls only one line matters: the one closest to the error that is the person's own. */
function choose(hits: Hit[], lines: string[]): Hit[] {
  const out: Hit[] = [];
  for (let i = 0; i < hits.length;) {
    const h = hits[i];
    if (!h.frame) {
      if (h.file) out.push(h);
      i++;
      continue;
    }
    let j = i + 1;
    while (
      j < hits.length &&
      hits[j].at - hits[j - 1].at <= 24 &&
      hits[j].frame === h.frame &&
      !broke(lines, hits[j - 1].at + 1, hits[j].at)
    ) {
      j++;
    }
    // pytest ends its list of steps with a line that names the error
    const end =
      h.frame === 'last' &&
      hits[j] &&
      !hits[j].frame &&
      hits[j].look === 'back' &&
      hits[j].file &&
      !broke(lines, hits[j - 1].at + 1, hits[j].at, /^_{5,}/)
        ? hits[j]
        : undefined;
    const own = hits.slice(i, j).filter((x) => x.file);
    if (end) {
      out.push(end);
      j++;
    } else if (own.length && !printed(lines, h.at)) {
      out.push(
        h.frame === 'last'
          ? { ...own[own.length - 1], at: hits[j - 1].at }
          : { ...own[0], at: h.at },
      );
    }
    i = j;
  }
  return out;
}
const broke = (
  lines: string[],
  from: number,
  to: number,
  mark = /^\s*(?:● |\d+\) |FAIL|FAILED|_{5,}|={5,}|Traceback|--- FAIL|[\w.]*(?:Error|Exception)\b|E\s{3})/,
) => {
  for (let i = from; i < to; i++) if (mark.test(lines[i])) return true;
  return false;
};
/** Jest shows where something was printed in the same way as where something broke. */
const printed = (lines: string[], at: number) => {
  for (let i = at - 1; i >= 0 && i > at - 40; i--) {
    if (/(?:^|\s)console\.\w+\s*$/.test(lines[i])) return true;
    if (BROKEN.test(lines[i])) return false;
  }
  return false;
};

/** What is wrong there, from the lines around it. */
function tell(lines: string[], h: Hit): string {
  const pair = expected(lines, h);
  if (h.look === 'ahead') return ahead(lines, h, pair);
  if (h.look === 'back') return back(lines, h, pair);
  return pair;
}
function ahead(lines: string[], h: Hit, pair: string): string {
  for (let i = h.at + 1; i < lines.length && i < h.at + 14; i++) {
    const s = lines[i];
    const says =
      /^E\s{2,}\S/.test(s) || (/^\S/.test(s) && !/^[~^|>\s]+$/.test(s) && !PLAIN.test(s));
    if (!says) continue;
    if (BROKEN.test(s) || /failed|panick/.test(s) || h.frame) return pair ? `${s}: ${pair}` : s;
    if (pair) return pair;
  }
  return pair;
}
function back(lines: string[], h: Hit, pair: string): string {
  let near = '';
  for (let i = h.at - 1; i >= 0 && i > h.at - 30; i--) {
    const s = lines[i];
    if (/^E\s{2,}\S/.test(s)) {
      near = s;
      if (!/^E\s{2,}\S/.test(lines[i - 1] ?? '')) return near;
      continue;
    }
    if (near) return near;
    if (BROKEN.test(s) && !/^\s*[●×✕✖]/.test(s)) {
      return pair && !/expected .* to /i.test(s) ? pair : full(lines, i);
    }
    if (/^\s*[●]/.test(s)) return pair || s;
  }
  if (pair) return pair;
  const above = lines[h.at - 1] ?? '';
  return ARROW.test(lines[h.at]) && /^\S.*\s/.test(above) ? above : '';
}

/** Node ends with a colon and says the rest two lines further down. */
function full(lines: string[], i: number): string {
  if (!/:\s*$/.test(lines[i])) return lines[i];
  for (let k = i + 1; k < i + 4; k++) {
    if (lines[k]?.trim()) {
      return /(?:!==|===|!=|==|deep)/.test(lines[k]) ? lines[k].trim() : lines[i];
    }
  }
  return lines[i];
}

/** "Expected: 6" and "Received: 2", wherever a tool puts them. */
function expected(lines: string[], h: Hit): string {
  let want = '';
  let got = '';
  let words = false;
  const back = h.look === 'back';
  for (let k = 1; k < 26 && !(want && got); k++) {
    const s = lines[back ? h.at - k : h.at + k];
    if (s === undefined || (k > 1 && /^\s*(?:●|\d+\)) /.test(s))) break; // the next error
    if (!/^\s+at \S/.test(s)) words = true;
    else if (words) break; // the calls of the one before
    const m = /^\s*(?:(expected|want|right)|(received|actual|got|left)):\s+(.+)$/i.exec(s);
    if (m && m[1]) want ||= m[3];
    else if (m) got ||= m[3];
  }
  return want && got ? `expected ${want.trim()}, got ${got.trim()}` : '';
}

function tidy(s: string): string {
  s = s
    .trim()
    .replace(/^E\s{2,}/, '')
    .replace(/^(?:warning|note):\s*/i, '')
    .replace(/^(?:\[[A-Z]+\]\s*)?(?:error|ERROR)(?:\[\w+\])?(?:\s+[A-Z]+\d+)?:\s*/, '')
    .replace(/^error\((?:TS)?\d+\):?\s*/, '')
    .replace(/^error\[(\w+)\]:?\s*/, '')
    .replace(/\s*\/\/ Object\.is equality$/, '')
    .replace(/^Un(?:caught|handled exception\.) /, '')
    .replace(/ \[[^[\]]+\.\w+proj(?:::[^\]]*)?\]$/, '')
    .replace(/^AssertionError(?: \[ERR_ASSERTION\])?: (?=\S)/, '')
    .replace(/\s+/g, ' ');
  return s.length > 160 ? `${s.slice(0, 157)}…` : s;
}

function join(dir: string, p: string): string {
  const win = dir.includes('\\');
  const sep = win ? '\\' : '/';
  const parts = dir.split(/[\\/]/);
  for (const x of p.split(/[\\/]/)) {
    if (x === '..') parts.pop();
    else if (x !== '.' && x !== '') parts.push(x);
  }
  return parts.join(sep);
}

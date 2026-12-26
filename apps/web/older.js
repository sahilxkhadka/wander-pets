// The page for browsers from before light-dark(): the last Chrome for Windows 7, older iPhones. They get the colours by day,
// in rules of their own that no newer browser reads. The rest of the styles stays as it is written.
import postcss from 'postcss';

const NEW = 'color: light-dark(#fff, #000)'; // who knows this knows color-mix() as well
const DAY_INK = '22 35 27'; // --wander-ink of every place by day

/** What is between the brackets of a function that begins at this place, in parts, and where it ends. */
function partsAt(text, start) {
  const parts = [''];
  let depth = 0;
  for (let i = text.indexOf('(', start); i < text.length; i++) {
    const letter = text[i];
    if (letter === ')' && --depth === 0) return { parts: parts.map((p) => p.trim()), end: i + 1 };
    if (letter === ',' && depth === 1) parts.push('');
    else if (depth) parts[parts.length - 1] += letter;
    if (letter === '(') depth++;
  }
  throw Error(`A bracket is missing: ${text}`);
}

/** Two colours mixed, in words that an older browser knows. */
function mixed([, first, second]) {
  const read = (part) => /^(.*?)(?:\s+([\d.]+)%|\s+var\(--[\w-]+\))?$/.exec(part);
  const [, colour, ofFirst] = read(first);
  const [, other, ofSecond] = read(second);
  const share = ofFirst ?? 100 - (ofSecond ?? 50);
  if (other === 'transparent') return colour;
  if (colour === 'var(--ink)') return `rgb(${DAY_INK} / ${share}%)`;
  if (colour === 'var(--accent)') return 'var(--wander-bg)'; // the pale ground of the place has a little of it, too
  return share >= 50 ? colour : other;
}

/** A value without light-dark() and color-mix(), or null if it has neither. */
export function byDay(value) {
  const found = /light-dark\(|color-mix\(/.exec(value);
  if (!found) return null;
  const { parts, end } = partsAt(value, found.index);
  const instead = found[0] === 'light-dark(' ? parts[0] : mixed(parts);
  const all = value.slice(0, found.index) + instead + value.slice(end);
  return byDay(all) ?? all;
}

/** The same styles, and after them the rules for older browsers. */
export function withOlder(css) {
  const root = postcss.parse(css);
  const older = postcss.atRule({ name: 'supports', params: `not (${NEW})` });
  root.walkRules((rule) => {
    const copy = rule.clone({ nodes: [] });
    rule.each((node) => {
      if (node.type !== 'decl') return;
      const value = byDay(node.value);
      if (value) copy.append(node.clone({ value }));
      if (/^mask/.test(node.prop)) copy.append(node.clone({ prop: `-webkit-${node.prop}` }));
    });
    if (!copy.nodes.length) return;
    let whole = copy;
    for (let up = rule.parent; up.type !== 'root'; up = up.parent) {
      whole = up.clone({ nodes: [whole] });
    }
    older.append(whole);
  });
  older.append(
    postcss.rule({ selector: ':root' }).append({ prop: 'color-scheme', value: 'light' }),
  );
  return `${css}${older}`;
}

/** For Vite. */
export const olderBrowsers = {
  name: 'older-browsers',
  generateBundle(_, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.fileName.endsWith('.css')) file.source = withOlder(String(file.source));
    }
  },
};

// What the dog does at which verb, at which job and at which news.
//   moves  one of these is a performance; { mill } walks on the spot for a while
//   pose   the rest it holds in between, sit if nothing is said
//   fx     what moves around it, in effects.js
//   bend   what happens to the dog itself, in effects.js
//   hat    what it wears, in props.js
//   verbs  the words for which it does this
const GO = { mill: 'go' };
const TROT = { mill: 'trot' };
const SNIFF = { mill: 'sniff' };
/** One of them when everything works again. */
export const TREATS = [
  ['jump', 'wag'],
  ['spin', 'wag'],
  ['wave'],
  ['beg'],
  ['five'],
  ['roll'],
  ['wag', 'bow'],
];

export const SCENES = {
  // ---- the verbs of Claude Code
  cook: {
    fx: 'cook',
    hat: 'chef',
    moves: [['tilt'], ['jump']],
    verbs:
      'baking blanching caramelizing concocting cooking fermenting flambéing garnishing julienning kneading leavening marinating onioning proofing sautéing seasoning simmering stewing tempering whisking zesting roasting toasting stirring',
  },
  cup: { fx: 'cup', moves: [['tilt'], ['beg']], verbs: 'brewing infusing percolating steeping' },
  noodle: { fx: 'noodle', moves: [['tilt'], ['beg']], verbs: 'noodling slurping' },
  music: {
    fx: 'music',
    hat: 'phones',
    pose: 'stand',
    moves: [['spin'], ['wag'], ['bow']],
    verbs:
      'bebopping beboppin boogieing choreographing composing grooving harmonizing improvising jitterbugging orchestrating razzledazzling razzmatazzing shimmying sockhopping vibing jamming dancing singing',
  },
  moonwalk: {
    fx: 'moonwalk',
    pose: 'stand',
    back: true,
    moves: [[GO]],
    verbs: 'moonwalking backtracking',
  },
  space: {
    fx: 'space',
    moves: [['gaze'], ['tilt']],
    verbs: 'orbiting quantumizing nucleating gravitating launching',
  },
  hyper: {
    fx: 'hyper',
    bend: 'wobble',
    pose: 'stand',
    moves: [['jump'], ['shake']],
    verbs: 'hyperspacing warping catapulting teleporting',
  },
  magic: {
    fx: 'magic',
    hat: 'wizard',
    moves: [['wave'], ['beg'], ['tilt']],
    verbs:
      'enchanting prestidigitating conjuring crystallizing manifesting sublimating polishing embellishing',
  },
  change: {
    fx: 'magic',
    tint: true,
    moves: [['tilt'], ['shake']],
    verbs: 'transfiguring transmogrifying transmuting metamorphosing',
  },
  burst: {
    fx: 'burst',
    moves: [['tilt'], ['gaze']],
    verbs: 'clauding actualizing effecting accomplishing actioning channeling doing',
  },
  garden: {
    fx: 'garden',
    moves: [['tilt'], ['gaze']],
    verbs:
      'cultivating germinating sprouting unfurling pollinating blooming symbioting growing gathering',
  },
  flutter: {
    fx: 'flutter',
    pose: 'stand',
    moves: [['jump'], ['spin'], ['bow']],
    verbs: 'fluttering frolicking pouncing booping playing chasing',
  },
  rain: {
    fx: 'rain',
    moves: [['shake'], ['gaze']],
    verbs: 'precipitating drizzling cascading raining',
  },
  storm: { fx: 'storm', moves: [['shake'], ['tilt']], verbs: 'thundering ionizing brainstorming' },
  snow: {
    fx: 'snow',
    moves: [['shake'], ['gaze'], ['jump']],
    verbs: 'frosting snowballing freezing chilling',
  },
  wind: {
    fx: 'wind',
    pose: 'stand',
    moves: [['shake'], ['gaze']],
    verbs: 'gusting swooping billowing blowing',
  },
  fog: { fx: 'fog', moves: [['gaze'], ['tilt']], verbs: 'misting nebulizing evaporating' },
  lab: {
    fx: 'lab',
    moves: [['tilt'], ['gaze']],
    verbs:
      'testing trying comparing measuring benchmarking osmosing synthesizing catalyzing distilling dissolving experimenting',
  },
  gears: {
    fx: 'gears',
    hat: 'helmet',
    moves: [['tilt']],
    verbs:
      'churning crunching whirring combobulating recombobulating bootstrapping working processing gitifying grinding',
  },
  forge: {
    fx: 'forge',
    hat: 'helmet',
    moves: [['five'], ['tilt']],
    verbs:
      'fixing repairing implementing adding creating making setting crafting forging forming building tinkering finagling hammering',
  },
  digits: {
    fx: 'digits',
    moves: [['gaze'], ['tilt']],
    verbs: 'computing calculating deciphering inferring coding hacking decoding',
  },
  mesh: { fx: 'mesh', moves: [['gaze'], ['tilt']], verbs: 'reticulating newtonifying weaving' },
  road: {
    fx: 'road',
    pose: 'stand',
    moves: [[GO]],
    verbs:
      'gallivanting meandering moseying perambulating schlepping waddling wandering zigzagging puttering ambulating slithering dillydallying lollygagging moving walking',
  },
  dash: {
    fx: 'road',
    pose: 'stand',
    moves: [[TROT]],
    verbs: 'galloping scampering scurrying skedaddling running hurrying racing',
  },
  sheep: { fx: 'sheep', pose: 'stand', moves: [[TROT]], verbs: 'herding wrangling mustering' },
  goose: { fx: 'goose', moves: [['tilt'], ['gaze']], verbs: 'honking quacking' },
  dig: {
    fx: 'dig',
    pose: 'stand',
    moves: [[SNIFF], ['bow']],
    verbs:
      'debugging investigating finding searching looking tracing analyzing analysing burrowing spelunking unraveling digging delving exploring',
  },
  sea: {
    fx: 'sea',
    bend: 'sea',
    moves: [['gaze'], ['tilt']],
    verbs: 'ebbing flowing sailing surfing drifting',
  },
  swirl: {
    fx: 'swirl',
    pose: 'stand',
    moves: [['spin']],
    verbs: 'swirling whirlpooling spinning twisting twirling',
  },
  wobble: {
    fx: 'dizzy',
    bend: 'wobble',
    moves: [['tilt'], ['shake']],
    verbs: 'undulating wibbling wobbling',
  },
  egg: {
    fx: 'egg',
    pose: 'down',
    moves: [],
    verbs: 'waiting hatching incubating roosting nesting bunning brooding',
  },
  dizzy: {
    fx: 'dizzy',
    moves: [['spin'], ['shake'], ['tilt']],
    verbs:
      'befuddling discombobulating flummoxing flibbertigibbeting kerfuffling boondoggling shenaniganing tomfoolering whatchamacalliting hullaballooing fiddlefaddling',
  },
  over: { fx: 'dizzy', bend: 'over', moves: [['tilt'], ['five']], verbs: 'topsyturvying flipping' },
  smoosh: { bend: 'smoosh', moves: [], verbs: 'smooshing squashing compressing' },
  lift: {
    fx: 'lift',
    bend: 'lift',
    moves: [['gaze'], ['tilt']],
    verbs: 'levitating floating hovering flying',
  },
  ponder: {
    fx: 'ponder',
    moves: [['tilt'], ['gaze']],
    verbs:
      'cerebrating cogitating contemplating considering deliberating determining elucidating ideating mulling musing philosophizing pondering pontificating puzzling ruminating thinking bloviating gesticulating reasoning',
  },
  puzzle: {
    fx: 'puzzle',
    moves: [['tilt'], ['five']],
    verbs:
      'refactoring integrating merging wiring migrating resolving splitting solving assembling connecting',
  },
  paint: {
    fx: 'paint',
    hat: 'beret',
    moves: [['tilt'], ['five']],
    verbs: 'doodling sketching architecting envisioning imagining drawing painting designing',
  },
  paper: {
    fx: 'read',
    hat: 'glasses',
    moves: [['tilt']],
    verbs:
      'reviewing checking studying learning understanding documenting newspapering perusing reading',
  },

  // ---- the jobs
  read: { fx: 'read', hat: 'glasses', moves: [['tilt']] },
  search: { fx: 'look', hat: 'hunter', moves: [[SNIFF], ['tilt']] },
  write: {
    fx: 'type',
    moves: [['five'], ['tilt']],
    verbs: 'writing updating editing typing renaming rewriting changing',
  },
  run: { fx: 'run', moves: [[TROT]] },
  test: { fx: 'test', moves: [['tilt']] },
  web: {
    fx: 'web',
    moves: [['gaze'], ['tilt']],
    verbs: 'browsing fetching downloading uploading deploying publishing',
  },
  plan: { fx: 'list', moves: [['tilt'], ['five']], verbs: 'planning listing preparing outlining' },
  tidy: {
    fx: 'box',
    moves: [['tilt'], ['five']],
    verbs: 'compacting cleaning removing deleting organizing packing installing sorting tidying',
  },
  sorry: { fx: 'rain', moves: [['shake']] },
  ask: { fx: 'ask', moves: [['wave'], ['five'], ['beg']], call: true },
  done: { fx: 'party', hat: 'party', moves: TREATS, once: true, call: true },

  // ---- the news
  quiet: { idle: true, moves: [] },
  running: { idle: true, duty: true, asleep: true, moves: [['gaze']] },
  broken: { idle: true, duty: true, moves: [['tilt']] },
  fixed: { idle: true, fx: 'party', moves: TREATS, once: true },
  tracking: { idle: true, duty: true, moves: [['sniff']] },
  found: { idle: true, duty: true, moves: [['wag']] },
};

const plain = (w) =>
  w
    .normalize('NFD')
    .replace(/[^a-z]/gi, '')
    .toLowerCase();
const VERBS = new Map(
  Object.entries(SCENES).flatMap(([n, s]) =>
    (s.verbs ?? '')
      .split(' ')
      .filter(Boolean)
      .map((v) => [plain(v), n]),
  ),
);
const WITH = Object.keys(SCENES).filter((n) => SCENES[n].verbs && n !== 'over' && n !== 'smoosh');
/** Some scene for an agent that does not say a word: another one in each turn. */
export const sceneAt = (turn) => WITH[(turn * 11) % WITH.length];
// for words that nobody knows
const ANY = [
  'ponder',
  'gears',
  'space',
  'magic',
  'music',
  'burst',
  'lab',
  'road',
  'garden',
  'mesh',
];
/** The scene for a verb, or for the first word it knows in what somebody made up. For words it does not know at all:
 * always the same for the same words. */
export function sceneOf(words) {
  const all = words
    .split(/[\s.…-]+/)
    .map(plain)
    .filter(Boolean);
  for (const w of [plain(words), ...all]) if (VERBS.has(w)) return VERBS.get(w);
  for (const w of all) {
    if (w.length > 5) for (const [v, n] of VERBS) if (v.slice(0, 5) === w.slice(0, 5)) return n;
  }
  let k = 0;
  for (const c of plain(words)) k = (k * 31 + c.charCodeAt(0)) | 0;
  return ANY[Math.abs(k) % ANY.length];
}

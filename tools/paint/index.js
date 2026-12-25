// Paints the dogs, see HELP. README.md in this folder says more.
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { HOMES, PICTURES } from '@wander-pets/engine';
import { STRIPS } from '@wander-pets/engine/painter';
import { Crew } from './crew.js';
import { ALL, FIVE } from './dogs.js';
import { portrait } from './faces.js';
import { cutouts, films } from './films.js';
import { group } from './group.js';
import { look } from './look.js';
import { FUR, WAITING, onPaper } from './paper.js';
import { ASSETS, ROOT, VSCODE, WEB } from './paths.js';
import { place } from './places.js';
import { poses } from './poses.js';
import { strips } from './strips.js';

const HELP = `Paints the dogs. No graphics card is needed.

  npm run paint look <dog> <clips>    a few pictures of each of these clips, in seconds: look.png
    --side <degrees>                  from which side: 0 from the front, 90 from the right
    --per <8>  --width <220>          so many pictures of a clip, and how wide each is
    --strips                          the clips and the camera of VS Code
  npm run paint films <dogs>          the dog for the web page, the React package and Chrome: packages/assets
  npm run paint cutouts <dogs>        the dog for a page that shows it without its place: packages/assets/cutout
  npm run paint strips <dogs>         the dog for VS Code: extensions/vscode/pictures
    --clips <clips>                   only these, in the colours that the dog has
  npm run paint faces <dogs>          portraits, for the lists of dogs and the notifications
  npm run paint tricks <dogs>         the dog in each of its tricks, small, for the buttons
  npm run paint places <places>       the places in pixels, out of their still pictures
  npm run paint group                 all five dogs in one picture, for Chrome
  npm run paint page                  the dogs that wait at the top of the web page, and how one gets its fur

  --to <file or folder>               writes somewhere else

<dogs>, <clips> and <places> are names with commas between them, or "all". npm takes options only after two dashes:
npm run paint -- look bodhi wag,sit --side 90
`;

/** The names in such a list. Stops when there is one that does not exist. */
function namesIn(text, what, all) {
  if (text === 'all') return all;
  const names = text?.split(',').filter(Boolean) ?? [];
  const unknown = names.filter((name) => !all.includes(name));
  if (names.length && !unknown.length) return names;
  const why = unknown.length ? `There is no ${what} "${unknown.join(', ')}".` : `Which ${what}?`;
  throw new Wrong(`${why} There are ${all.join(', ')}.`);
}
class Wrong extends Error {}

const crew = new Crew();
const say = (line) => console.log(line);
const CLIPS = Object.keys(PICTURES);

const COMMANDS = {
  async look([dog, clips], { side, per = 8, width = 220, strips = false, to = 'look.png' }) {
    const [one] = namesIn(dog, 'dog', strips ? ALL : FIVE);
    const names = namesIn(clips, 'clip', strips ? STRIPS : CLIPS);
    const numbers = { side: side && Number(side), per: Number(per), width: Number(width) };
    await look(one, names, { strips, ...numbers, to: resolve(to), done: say });
  },
  async films([dogs], { clips, to = ASSETS }) {
    const only = clips && namesIn(clips, 'clip', CLIPS);
    const each = namesIn(dogs, 'dog', FIVE);
    await Promise.all(
      each.map((dog) => films(crew, dog, { clips: only, to: resolve(to), done: say })),
    );
  },
  async cutouts([dogs], { clips, to = ASSETS }) {
    const only = clips && namesIn(clips, 'clip', CLIPS);
    const each = namesIn(dogs, 'dog', FIVE);
    await Promise.all(
      each.map((dog) => cutouts(crew, dog, { clips: only, to: resolve(to), done: say })),
    );
  },
  async strips([dogs], { clips, to = join(VSCODE, 'pictures') }) {
    const only = clips && namesIn(clips, 'clip', STRIPS);
    const each = namesIn(dogs, 'dog', ALL);
    await Promise.all(
      each.map((dog) => strips(crew, dog, { clips: only, to: resolve(to), done: say })),
    );
  },
  async faces([dogs]) {
    const each = namesIn(dogs, 'dog', FIVE);
    await Promise.all(each.map(async (dog) => say(await crew.do(portrait, { dog }))));
  },
  async tricks([dogs]) {
    const each = namesIn(dogs, 'dog', FIVE);
    await Promise.all(each.map(async (dog) => say(await crew.do(poses, { dog }))));
  },
  async places([places], { to = join(ASSETS, 'img') }) {
    const each = namesIn(places, 'place', Object.values(HOMES));
    const folder = resolve(to);
    await Promise.all(each.map(async (name) => say(await crew.do(place, { name, folder }))));
  },
  async page(_, { to = join(WEB, 'src/images/dogs') }) {
    const folder = resolve(to);
    const each = [...WAITING, ...FUR];
    await Promise.all(each.map(async (job) => say(await crew.do(onPaper, { ...job, folder }))));
  },
  group: (_, { to = join(ROOT, 'packages/ui/src/images/group.webp') }) => group(resolve(to)),
};

try {
  const text = { type: 'string' };
  const yes = { type: 'boolean' };
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      ...{ clips: text, to: text, side: text, per: text, width: text },
      ...{ strips: yes, help: { ...yes, short: 'h' } },
    },
  });
  const [command, ...names] = positionals;
  if (values.help || !command) {
    console.log(HELP);
  } else {
    if (!COMMANDS[command]) throw new Wrong(`There is no command "${command}".\n\n${HELP}`);
    const start = performance.now();
    await COMMANDS[command](names, values);
    say(`done after ${((performance.now() - start) / 1000).toFixed(0)} s`);
  }
} catch (error) {
  if (!(error instanceof Wrong) && !error.code?.startsWith('ERR_PARSE_ARGS')) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await crew.dismiss();
}

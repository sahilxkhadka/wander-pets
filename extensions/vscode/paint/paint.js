// Paints a dog that somebody has made, once, in a process of its own that gives way to everything else on the computer.
//
//     node paint.js <folder> <name> <the dog, as JSON>
//
// Then there are <folder>/<name>.json and <folder>/<name>/<clip>.bin, just like the files that tools/dogs.mjs makes of the
// five dogs. If it is stopped on the way, it goes on from there the next time. The parent hears how far it is.
import { access, mkdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { rmSync } from 'node:fs';
import { availableParallelism, constants, setPriority } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { deflateRaw } from 'node:zlib';
import {
  PUPPY,
  Painter,
  STRIPS,
  Strips,
  asText,
  lookOf,
  palette,
} from '@wander-pets/engine/painter';

const HAIRS = 80000;
const SILENT = 5 * 60_000; // milliseconds: a painter that has not finished anything for so long is gone
const deflate = promisify(deflateRaw);

/** One of the threads that paint. */
async function hand() {
  const here = (name) => readFile(join(__dirname, 'painter', name));
  const painter = await Painter.load(await here('fur.wasm'), await here('dog.skn'));
  const strips = new Strips(painter.dog(workerData, { hairs: HAIRS }));
  let colours;
  parentPort.on('message', async (job) => {
    if (job.part) {
      parentPort.postMessage({ some: strips.samples(...job.part) });
    } else if (job.colours) {
      ({ colours } = job);
    } else {
      const { about, bytes } = strips.clip(job.clip, colours);
      parentPort.postMessage({ clip: job.clip, about, bytes: await deflate(bytes, { level: 9 }) });
    }
  });
  parentPort.postMessage({ ready: true });
}

/** Writes a file so that it is either there as a whole or not at all. */
async function put(file, what) {
  const draft = `${file}.${process.pid}`;
  await writeFile(draft, what);
  await rename(draft, file);
}
const isThere = (file) =>
  access(file).then(
    () => true,
    () => false,
  );
const isAlive = (pid) => {
  try {
    return process.kill(pid, 0); // asks only
  } catch {
    return false;
  }
};

/** Several windows may want the same dog: only one of them paints it. Gives false if another one has painted it meanwhile. */
async function lock(file, isDone, wait) {
  for (;;) {
    try {
      await writeFile(file, String(process.pid), { flag: 'wx' });
      process.on('exit', () => rmSync(file, { force: true }));
      return true;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
    const pid = Number(await readFile(file, 'utf8').catch(() => 0));
    const { mtimeMs } = await stat(file).catch(() => ({ mtimeMs: 0 }));
    if (await isDone()) return false;
    if (!isAlive(pid) || Date.now() - mtimeMs > SILENT) await rm(file, { force: true });
    else await wait();
  }
}

async function main(folder, name, dog) {
  process.on('disconnect', () => process.exit()); // VS Code is closing
  setPriority(constants.priority.PRIORITY_LOW); // the threads inherit it
  const parts = join(folder, name);
  const list = join(parts, 'done.json');
  const whole = join(folder, `${name}.json`);
  const all = dog.puppy ? PUPPY : STRIPS;
  await mkdir(parts, { recursive: true });
  const read = () => readFile(list, 'utf8').then(JSON.parse, () => ({ colours: null, clips: {} }));
  const tell = ({ clips }) => process.send?.({ done: Object.keys(clips).length, of: all.length });

  const lockFile = join(folder, `${name}.lock`);
  const isMine = await lock(
    lockFile,
    () => isThere(whole),
    async () => {
      tell(await read());
      await sleep(2000);
    },
  );
  if (!isMine) return;

  const done = await read();
  const left = all.filter((clip) => !done.clips[clip]);
  const many = Math.min(Math.max(Math.floor(availableParallelism() / 3), 1), 3);
  const some = []; // of all its colours, from every thread
  const waiting = []; // threads, until the colours are chosen
  const work = (i) =>
    new Promise((ok, no) => {
      const worker = new Worker(__filename, { workerData: dog });
      const next = () => {
        const clip = left.shift();
        if (clip) worker.postMessage({ clip });
        else worker.terminate().then(ok, no);
      };
      const begin = () => {
        worker.postMessage({ colours: done.colours });
        next();
      };
      const hear = async (m) => {
        if (m.ready) {
          if (done.colours) begin();
          else worker.postMessage({ part: [i, many] });
        } else if (m.some) {
          some[i] = m.some;
          if (waiting.push(begin) < many) return;
          done.colours = palette(some.flat(), lookOf(dog).collar);
          for (const go of waiting) go();
        } else {
          await put(join(parts, `${m.clip}.bin`), m.bytes);
          done.clips[m.clip] = m.about;
          await put(list, JSON.stringify(done));
          await utimes(lockFile, new Date(), new Date()); // still here
          tell(done);
          next();
        }
      };
      worker.on('error', no);
      worker.on('message', (m) => hear(m).catch(no));
    });
  tell(done);
  await Promise.all(Array.from({ length: many }, (_, i) => work(i)));
  const { colours, clips } = done;
  await put(whole, JSON.stringify({ colours: asText(colours), clips }));
  await rm(list, { force: true });
}

if (isMainThread) {
  const [folder, name, dog] = process.argv.slice(2);
  main(folder, name, JSON.parse(dog)).then(
    () => process.exit(),
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
} else {
  void hand();
}

// From painted pictures to a film that one can see through. ffmpeg does it: first it keeps the pictures without any loss,
// then it makes a small film of them.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { devNull, tmpdir } from 'node:os';
import { join } from 'node:path';

const words = (text) => text.split(' ');
const even = (v) => Math.round(v / 2) * 2;
const VP9 = words(
  '-c:v libvpx-vp9 -b:v 0 -deadline good -row-mt 0 -threads 1 -auto-alt-ref 0 -sharpness 4',
);
const COLOURS = words('-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv');

/** Starts ffmpeg. ended: when it is done, and it fails if ffmpeg does. */
function ffmpeg(...args) {
  const child = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args.flat()], {
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  const ended = once(child, 'close').then(
    ([code]) => {
      if (code) throw Error('ffmpeg could not make the film.');
    },
    (error) => {
      throw Error('The films take ffmpeg: https://ffmpeg.org/download.html', { cause: error });
    },
  );
  child.stdin.on('error', () => {}); // ended tells about it
  return { stdin: child.stdin, ended };
}

export class Take {
  static async begin(width, height, fps) {
    return new Take(await mkdtemp(join(tmpdir(), 'wander-pets-')), width, height, fps);
  }
  constructor(folder, width, height, fps) {
    this.folder = folder;
    this.file = join(folder, 'take.mkv');
    this.recorder = ffmpeg(
      words(`-f rawvideo -pix_fmt rgba -s ${width}x${height} -r ${fps} -i -`),
      words('-c:v ffv1 -level 3 -threads 1 -pix_fmt bgra'),
      this.file,
    );
  }

  /** One more picture: four bytes a point, the last one says how solid it is. */
  async add(picture) {
    const { stdin, ended } = this.recorder;
    if (!stdin.write(picture.slice())) await Promise.race([once(stdin, 'drain'), ended]);
  }

  /** Makes the small film, and gives its size in bytes. every: there is a whole picture at least so often, all others say only
   * what is new in them; isLong: the dog has long hair, that takes more care; rough: how
   * roughly the others may be drawn, from 0 to 63. */
  async save(to, { width, height, isLong, rough, every }) {
    this.recorder.stdin.end();
    await this.recorder.ended;
    const size = `scale=${even(width)}:${even(height)}:flags=lanczos`;
    const film = [
      ...['-i', this.file, '-an'],
      ...['-vf', `${size}:out_color_matrix=bt709:out_range=tv,format=yuva420p`],
      ...[...VP9, '-g', String(every), ...COLOURS],
    ];
    if (isLong) {
      const twice = words(`-crf 38 -cpu-used 0 -passlogfile ${join(this.folder, 'log')}`);
      await ffmpeg(film, twice, words('-pass 1 -f null'), devNull).ended;
      await ffmpeg(film, twice, words('-pass 2'), to).ended;
    } else {
      await ffmpeg(film, words(`-crf ${rough} -cpu-used 1`), to).ended;
    }
    return (await stat(to)).size;
  }

  remove() {
    this.recorder.stdin.destroy();
    return rm(this.folder, { recursive: true, force: true });
  }
}

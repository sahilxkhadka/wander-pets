// What all coding agents have in common: turns that begin and end, and a place on the stage for as long as there is
// something to tell.
import type { Agents } from './agent';
import type { Job } from './calls';
import type { Shell } from './main';

/** An agent as the view sees it. what: "reads cart.js". light: what a test has just said. took: it has finished, after
 * so many seconds. old: that was a while ago. */
export interface Pal {
  id: string;
  who: string;
  title: string;
  /** The project it works in, if that is not the one of this window. */
  where?: string;
  job: Job;
  what: string;
  word?: string;
  helpers: number;
  turn: number;
  took?: number;
  old?: boolean;
  light?: 'good' | 'bad';
}

/** So long is what an agent has done news, and so long it keeps its place afterwards. */
const SEEN = 45_000;
const STAYS = 5 * 60_000;
/** No turn counts for longer than that. */
const LONGEST = 4 * 3_600_000;

export abstract class Agent {
  abstract readonly id: string;
  abstract readonly who: string;
  title = '';
  /** It works in another project than the one of this window. */
  guest = false;
  /** How many turns there were, when the last one began, and when it was over. */
  turn = 0;
  began = 0;
  over = 0;
  /** When somebody was there to see the end, and since when the agent waits for an answer. */
  seen = 0;
  asked = 0;
  /** Nothing has happened that somebody wants to know. */
  protected hidden = false;
  /** So many milliseconds of this turn it has waited for answers. */
  private waited = 0;
  /** When something about it changes by itself. */
  next = Infinity;
  private word?: string;
  private last = { word: '', at: 0 };

  constructor(
    protected readonly agents: Agents,
    readonly shell?: Shell,
  ) {}

  protected begins(at = Date.now()): void {
    this.turn++;
    this.hidden = false;
    this.began = at;
    this.over = 0;
    this.asked = 0;
    this.waited = 0;
    this.word = this.last.at > Date.now() - 3000 ? this.last.word : undefined;
  }
  protected ends(): void {
    this.over = Date.now();
    this.answered(this.over);
    this.seen = this.agents.focused ? this.over : 0;
    this.word = undefined;
  }
  private answered(t: number): void {
    if (this.asked) this.waited += t - this.asked;
    this.asked = 0;
  }
  /** A turn is over: that goes into the diary. id: a name for it, if other windows know it too. */
  protected kept(id?: string): void {
    // a computer that was shut in the middle of it has slept, not worked
    const ms = Math.min(Math.max(this.over - this.began - this.waited, 0), LONGEST);
    this.agents.dog.diary.add({ turns: 1, ms }, id);
  }
  /** The word that it shows while it works. It may come a moment before anything else is known of a turn. */
  mutters(word: string): void {
    this.last = { word, at: Date.now() };
    if (word === this.word || this.over || !this.turn) return;
    this.word = word;
    this.agents.changed();
  }
  protected get muttering(): string | undefined {
    return this.word;
  }

  protected get where(): string {
    return '';
  }
  protected abstract now(t: number): Pick<Pal, 'job' | 'what'> & Partial<Pal>;
  /** What the view shows of it, if anything. What it has done stays news until somebody has been there to see it. */
  pal(t: number): Pal | undefined {
    const { over, seen } = this;
    this.next = Infinity;
    if (!this.turn || this.hidden || (over && seen && t - seen > STAYS)) return undefined;
    const now = this.now(t);
    const old = !!over && !!seen && t - seen >= SEEN;
    if (over && seen) this.next = Math.min(this.next, seen + (old ? STAYS + 1 : SEEN));
    if (now.job !== 'ask') this.answered(t);
    else this.asked ||= t;
    return {
      id: this.id,
      who: this.who,
      title: this.title,
      ...(this.where && { where: this.where }),
      helpers: 0,
      turn: this.turn,
      ...now,
      ...(over ? { took: Math.round((over - this.began) / 1000), old } : { word: this.word }),
    };
  }
  abstract stop(): void;
}

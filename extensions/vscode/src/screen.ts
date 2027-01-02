// An agent as it shows itself in the terminal. Other agents than Claude Code are only followed by that: a sign in the
// title of the window, a line that says how to stop them, a question. Of Claude Code only the word it shows is taken
// from here.
import type { Agents } from './agent';
import { Call, callOf, Job, short } from './calls';
import type { Shell } from './main';
import { Agent } from './pal';
import type { Session } from './session';

const COLOUR = /\x1b\[[0-9;:]*m/g;
const MOVE =
  /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][A-Z0-9]|\x1b[=>78]/g;
const TITLE = /\x1b\][02];([^\x07\x1b]*)/g;
/** The text without the signs that paint it. A word may have several colours, so these leave no gap. */
const plain = (s: string) => s.replace(COLOUR, '').replace(MOVE, ' ');

/** The word of Claude Code: "✻ Swirling…". */
const WORD =
  /[*·✢✳✶✻✽] {1,3}(\p{Lu}[\p{L}'-]+(?: [\p{L}\d'/.-]+){0,7})…|(?:^|\s)(\p{Lu}[\p{L}'-]*in[g'])…/u;
/** What others say in its place: "Working (12s • esc to interrupt)". */
const PHRASE = /(\p{Lu}[^\n(…•]{2,70}?)(?:…|\.{1,3})?\s*\([^()\n]{0,30}\b(?:esc|ctrl ?[+-] ?c)\b/iu;
/** Only the letters that are new were painted: "L o  at". */
const PIECES = /\s{2}|(?:^|\s)(?![AI](?:\s|$))\p{L}(?:\s|$)/iu;
const STOP =
  /\b(?:esc(?:ape)?|ctrl ?[+-] ?c)\b[^\n]{0,10}\b(?:interrupt|stop|abort)\b|\([^()\n]{0,12}\besc to cancel\b/i;
const SPINS = /^\s*[◐◑◒◓✦\u2800-\u28ff]/;
const CALLS = /^\s*✋|action required/i;
const ASKS =
  /[^\n]{0,60}\b(?:Do you want to|Would you like to|Allow (?:this|once|command|execution)|needs? your (?:approval|permission)|Waiting for (?:user )?(?:confirmation|approval)|requires? approval)\b[^\n?]{0,60}\??|[([](?:y\/n|Y\/n|y\/N)[)\]]/;
const STEP =
  /[▸•●⏺⊶?]\s+(Running|Shell|Reading|ReadFile|Searching|SearchText|FindFiles|Editing|Edit|Writing|WriteFile|WebFetch|GoogleSearch)\s+([^\n·│]{2,60})/g;
/** So long the last step is shown. */
const STAYS = 4000;
/** An agent that is at work always changes something in its window. */
const QUIET = 2500;

/** A step in the words of the terminal: "Running npm test". */
function stepOf(does: string, what: string): Call {
  if (/^(?:Running|Shell)$/.test(does)) return callOf('Bash', { command: what }, '');
  if (/^Read/.test(does)) return callOf('Read', { file_path: what }, '');
  if (/^(?:Search|Find)/.test(does)) return callOf('Grep', { pattern: what }, '');
  if (/^(?:Web|Google)/.test(does)) return callOf('WebSearch', { query: what }, '');
  return callOf('Edit', { file_path: what }, '');
}

export class Screen extends Agent {
  readonly id: string;
  readonly who: string;
  /** What is known of Claude Code from its files. */
  session?: Session;
  private job: Job = 'rest';
  private what = '';
  private step?: { call: Call; till: number };
  private text = '';
  private due?: NodeJS.Timeout;
  private timer?: NodeJS.Timeout;
  /** When it last showed that it is at work, since when the title spins, and whether it ever did. */
  private busyAt = 0;
  private spunAt = 0;
  private spins = false;

  constructor(agents: Agents, shell: Shell, n: number) {
    super(agents, shell);
    this.id = `terminal-${n}`;
    this.who = shell.who!;
    shell.tap = (s) => this.hear(s);
  }
  stop(): void {
    clearTimeout(this.timer);
    clearTimeout(this.due);
    if (this.shell) this.shell.tap = undefined;
  }

  /** Some agents paint their whole window many times a second. It is looked at now and then, and only at the last of
   * it. */
  private hear(s: string): void {
    if (this.session?.known && !this.agents.looking) return;
    this.text = (this.text + s).slice(-16384);
    this.due ??= setTimeout(() => {
      const all = this.text;
      this.due = undefined;
      this.text = '';
      if (this.session?.known) this.listen(all);
      else this.look(all);
    }, 150);
  }
  private listen(s: string): void {
    if (!s.includes('…')) return;
    const w = WORD.exec(plain(s));
    const word = w?.[1] ?? w?.[2];
    if (word) this.session!.mutters(word);
  }
  private look(s: string): void {
    const t = Date.now();
    const text = plain(s);
    const titles = [...s.matchAll(TITLE)].map((m) => m[1]);
    const title = titles.pop();
    const ask = ASKS.exec(text);
    const calls = !!title && CALLS.test(title);
    const spins = title !== undefined && SPINS.test(title);
    const rests = title !== undefined && !spins && !calls;
    const working = this.job === 'think' || this.job === 'ask';
    this.spins ||= spins || titles.some((x) => SPINS.test(x));
    if (spins) this.spunAt ||= t;
    else if (title !== undefined) this.spunAt = 0;
    if (title && this.who === 'Codex') {
      this.title = title
        .replace(SPINS, '')
        .split(' | ')
        .slice(calls ? 1 : 0, -1)
        .join(' | ')
        .trim();
    }
    const step = [...text.matchAll(STEP)].pop();
    if (step) this.step = { call: stepOf(step[1], step[2].trim()), till: t + STAYS };
    if (ask || calls) {
      this.starts();
      this.set('ask', this.question(t, ask?.[0]));
      return;
    }
    if (rests && this.spins) {
      if (working) this.finish();
      return;
    }
    if (STOP.test(text) || (this.spunAt && t - this.spunAt >= 400)) {
      // some let the title spin for a moment when they start
      this.starts();
      this.busyAt = t;
      this.set('think', '');
      this.arm();
    } else if (this.job === 'think') {
      this.busyAt = t;
    } else {
      return;
    }
    const w = this.who === 'Claude' ? WORD.exec(text) : PHRASE.exec(text);
    const word = (w?.[1] ?? w?.[2])?.trim();
    if (word && !PIECES.test(word)) this.mutters(word);
    if (step) this.agents.changed();
  }
  /** What it asks: the step it wants to take, if that has just been shown, or else what it says. */
  private question(t: number, said?: string): string {
    const call = this.step && this.step.till > t + STAYS - 1000 ? this.step.call : undefined;
    if (call && (said || this.job !== 'ask')) return `may it ${call.may} ${call.what}?`;
    if (said) return short(said.replace(/^[^\p{L}]+/u, ''), 60);
    return this.job === 'ask' ? this.what : '';
  }
  private starts(): void {
    if (!this.turn || this.over) this.begins();
  }
  private set(job: Job, what: string): void {
    if (job === this.job && what === this.what) return;
    this.job = job;
    this.what = what;
    this.agents.changed();
  }
  /** Without a sign in the title nobody says that it has finished: it is only quiet then. */
  private arm(): void {
    this.timer ??= setTimeout(
      () => {
        this.timer = undefined;
        if (this.job !== 'think') return;
        if (Date.now() - this.busyAt >= QUIET) this.finish();
        else this.arm();
      },
      Math.max(this.busyAt + QUIET - Date.now(), 50),
    );
  }
  private finish(): void {
    this.ends();
    if (!this.session) this.kept();
    this.step = undefined;
    this.set('done', '');
  }
  protected now(t: number): ReturnType<Agent['now']> {
    const { step, job, what } = this;
    if (job !== 'think' || !step || step.till <= t) return { job, what };
    this.next = step.till;
    return { job: step.call.job, what: `${step.call.does} ${step.call.what}` };
  }
}

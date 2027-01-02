// A session of Claude Code, followed by its small file and its log, see claude.ts.
import type { Agents } from './agent';
import { Call, callOf, HELPS, Job, short } from './calls';
import { awaitLog, logOf, type State, Tail } from './claude';
import { bare, goThere, Run, saysPassed, wasStopped } from './ear';
import type { Shell } from './main';
import { bringsBack, type Meter, typed } from './meter';
import * as path from 'path';
import { Agent } from './pal';
/* eslint-disable @typescript-eslint/no-explicit-any */

/** Most of what it does takes no time at all, but somebody wants to see it: so long it is shown. */
const FLASH = 3000;
/** A turn of which nothing was heard for so long is over, whatever the log says. */
const SILENT = 10 * 60_000;
const pause = () => new Promise<void>((ok) => setTimeout(ok, 250));
/** The log holds whole files and pictures too. Such lines are known by how they begin. */
const USELESS = /"attachment":\{|^\{"type":"(?!assistant|user|system|call-started|queue-operation)/;
/** Files that no test is about. */
const DOCS = /\.(?:mdx?|txt|rst|adoc)$/i;
const textOf = (content: any): string => {
  if (typeof content === 'string') return content;
  return Array.isArray(content) ? content.map((b) => b?.text ?? '').join('\n') : '';
};
/** "API Error: Repeated 529 Overloaded errors. The API is at …" is Repeated 529 Overloaded errors. */
const first = (said: string) =>
  short(said.replace(/^API Error:\s*/, '').split(/[.!?]\s/)[0], 70) || 'no answer from the model';
/** What a command has printed, and its exit code as far as it is known. hidden: its exit code is that of another
 * program. */
function outcome(r: any, more: any, hidden: boolean): { output: string; code?: number } {
  const said = textOf(r.content);
  const exit = /^(?:Error: )?Exit code (\d+)\n?/.exec(said);
  let output = exit ? said.slice(exit[0].length) : said;
  if (more?.stdout !== undefined) output = [more.stdout, more.stderr].filter(Boolean).join('\n');
  if (r.is_error) return { output, code: exit ? +exit[1] : undefined };
  if (more?.hiddenRunFailure) return { output, code: 1 };
  if (!hidden) return { output, code: 0 };
  const passed = saysPassed(output);
  return { output, code: passed === undefined ? undefined : +!passed };
}

export class Session extends Agent {
  readonly id: string;
  readonly who = 'Claude';
  /** When its process was last known to run, and whether a turn is on. */
  checked = Date.now();
  busy = false;
  private latest?: State;
  private calls = new Map<string, Call>();
  private helpers = new Set<string>();
  /** When this turn was first noticed, what it does between its calls, whether the model has said anything, whether
   * that was its last word, and why it does not answer. */
  private since = 0;
  private prompt?: string; // a name for the turn that every window knows
  private says: Job = 'think';
  private spoke = false;
  private ended = false;
  private stuck?: string;
  /** Whether a command goes on in the background. */
  private runs = false;
  private flash?: { job: Job; light?: 'good' | 'bad'; what: string; till: number };
  /** The files of this turn, when code was last written, and the last check. */
  private files = new Set<string>();
  private wrote = 0;
  private check?: { command: string; code: number; at: number; turn: number };
  private broken?: Run;
  private tail?: Tail;
  private later?: NodeJS.Timeout;
  /** Counts what it writes with commands and through helpers. */
  meter?: Meter;
  /** The last prompt in the log. */
  private asks?: { id: string; at: number };
  /** Whether the log says that a turn is on, since when, and what tells of a log that is not there yet. */
  private going = false;
  private heard = 0;
  private hopes?: { close(): void };

  /** guest: it works in another project. */
  constructor(
    agents: Agents,
    private state: State,
    shell?: Shell,
    guest = false,
  ) {
    super(agents, shell);
    this.id = `claude-${state.pid || state.sessionId}`;
    this.guest = guest;
    this.mute = !state.status;
    this.name();
  }
  /** Older versions of Claude Code do not say in the small file what they are doing, and there may be no such file.
   * The log shows it, and so does the terminal. */
  private mute: boolean;
  get known(): boolean {
    return !this.mute || !this.shell;
  }
  get sends(): boolean {
    return this.helpers.size > 0;
  }
  protected override get where(): string {
    return this.guest ? path.basename(this.state.cwd) : '';
  }
  get from(): State {
    return this.state;
  }
  private name(): void {
    if (this.state.nameSource !== 'derived') this.title = this.state.name ?? '';
  }

  /** The small file has changed. Two things need a second look: a command such as /context is over in a moment and is
   * no turn, and a menu that somebody opens is a dialog too, which only counts in the middle of a turn. The log knows
   * whether that is over. While a command of Claude goes on in the background the state is "shell", and Claude itself
   * rests. */
  told(s: State, sure = false): void {
    this.mute = !s.status;
    if (this.mute) {
      if (s.sessionId !== this.state.sessionId) this.other();
      this.state = this.latest = s;
      this.checked = Date.now();
      this.name();
      void this.guess();
      return;
    }
    this.goes(s, sure);
  }
  private goes(s: State, sure = false): void {
    const was = this.busy;
    const other = s.sessionId !== this.state.sessionId;
    const menu = s.waitingFor === 'dialog open';
    const busy = s.status === 'busy' || (s.status === 'waiting' && (!menu || (was && !this.ended)));
    this.latest = s;
    this.checked = Date.now();
    if (!sure && (menu ? was : busy && !was)) {
      void (menu ? this.caughtUp() : pause()).then(() => {
        this.goes(this.latest!, true);
        this.agents.changed();
      });
      return;
    }
    this.state = s;
    this.busy = busy;
    if (!menu) this.runs = s.status === 'shell';
    this.name();
    if (other) this.other();
    if (this.busy && !was) this.start(s.promptedAt);
    else if (was && !this.busy) void this.finish();
  }
  /** The same process goes on with another log. */
  private other(): void {
    this.stop();
    this.tail = undefined;
    this.going = false;
    this.calls.clear();
    this.helpers.clear();
  }
  /** Learns from the log whether a turn is on. */
  private async guess(): Promise<void> {
    if (await this.open(true)) {
      this.hopes?.close();
      this.hopes = undefined;
      return;
    }
    this.hopes ??= awaitLog(this.state, () => {
      this.hopes?.close();
      this.hopes = undefined;
      void this.guess();
    });
  }
  /** The log has been read, or nothing has been heard of it for a while. */
  read(): void {
    if (this.mute) {
      const t = Date.now();
      // a command may take long, but nothing else does
      const on =
        this.going && ((this.calls.size > 0 && this.state.pid > 0) || t - this.heard < SILENT);
      if (on !== this.busy) this.goes({ ...this.state, status: on ? 'busy' : 'idle' });
    }
    this.agents.changed();
  }
  /** A turn has begun. asked: when somebody sent the prompt, if the state says so. */
  private start(asked?: number): void {
    const t = Date.now();
    const at = asked ?? t;
    this.since = t;
    this.begins(at < t && (!this.turn || t - at < 5000) ? at : t);
    this.prompt = this.began === asked ? `${this.state.sessionId} ${asked}` : undefined;
    this.says = 'think';
    this.spoke = false;
    this.ended = false;
    this.stuck = undefined;
    this.files.clear();
    this.listen();
    void this.agents.measure(this);
  }
  /** Follows the log. It may be a moment before there is one. */
  listen(tries = 0): void {
    if (!this.busy || !this.agents.curious) return;
    clearTimeout(this.later);
    void this.open().then((there) => {
      if (!there && this.busy && tries < 4) {
        this.later = setTimeout(() => this.listen(tries + 1), 250 * 2 ** tries);
      }
    });
  }
  private async open(late = false): Promise<boolean> {
    if (!this.tail) {
      const id = this.state.sessionId;
      const f = await logOf(this.state);
      if (!f || this.tail || id !== this.state.sessionId || (!this.busy && !late)) {
        return !!this.tail;
      }
      this.tail = new Tail(
        f,
        (l, old) => this.line(l, old),
        () => this.read(),
        () => (this.agents.looking && this.agents.focused ? 100 : 700),
      );
    }
    try {
      this.tail.start();
      return true;
    } catch {
      this.tail = undefined; // it is gone again
      return false;
    }
  }
  stop(): void {
    clearTimeout(this.later);
    this.hopes?.close();
    this.hopes = undefined;
    this.tail?.stop();
  }

  /** The last lines of the log come a moment after the state. */
  async caughtUp(): Promise<void> {
    await pause();
    if (!this.tail && this.agents.curious) await this.open(true);
    await this.tail?.read();
  }
  private async finish(): Promise<void> {
    const { turn } = this;
    await this.caughtUp();
    const run = this.broken;
    this.broken = undefined;
    if (run && this.agents.wrote <= run.started && !this.guest) this.agents.dog.done(run); // it has stopped, and this is still broken
    if (this.busy || this.turn !== turn) return;
    if (this.latest?.status === 'busy') return this.finish(); // it goes on at once
    this.ends();
    this.hidden = !this.spoke && this.over - this.since < 1300; // a command like /context is nothing to tell
    if (!this.prompt && this.asks && this.asks.at > this.since - 5000) {
      this.prompt = `${this.state.sessionId} ${this.asks.id}`;
    }
    if (!this.hidden) this.kept(this.prompt);
    void this.agents.measured(this);
    if (!this.mute) this.stop();
    this.calls.clear();
    this.helpers.clear();
    this.flash = undefined;
    this.agents.changed();
  }

  // ---- the log
  /** before: it was there before the first look. It may be of this turn all the same. */
  private line(l: string, before: boolean): void {
    if (USELESS.test(l.slice(0, 1200))) return;
    let j: any;
    try {
      j = JSON.parse(l);
    } catch {
      return;
    }
    if (j.isSidechain) return;
    const at = Date.parse(j.timestamp) || Date.now();
    const old = before && at < (this.mute && !this.busy ? Date.now() : this.began) - 400;
    this.heard = at;
    switch (j.type) {
      case 'assistant':
        this.model(j, old);
        return;
      case 'user':
        this.person(j, at, before, old);
        return;
      case 'call-started': {
        // before that somebody may have been asked whether it may
        const call = this.calls.get(j.toolUseId);
        if (call) call.at = Date.now();
        return;
      }
      case 'queue-operation':
        if (typeof j.content === 'string') this.helped(j.content);
        return;
    }
    if (j.subtype === 'api_error') {
      this.stuck = 'no answer from the model yet';
    } else if (j.subtype === 'compact_boundary') {
      this.calls.clear();
      this.ended = true;
    } else if (j.subtype === 'turn_duration' && !j.pendingBackgroundAgentCount) {
      this.helpers.clear();
    }
  }
  /** What the model says, and the tools it asks for. */
  private model(j: any, old: boolean): void {
    const content = j.message?.content;
    this.spoke ||= !old;
    this.stuck = j.isApiErrorMessage ? first(textOf(content)) : undefined;
    this.ended = j.message?.stop_reason === 'end_turn';
    this.going = !this.ended && !j.isApiErrorMessage;
    if (this.stuck || !Array.isArray(content)) return;
    for (const b of content) {
      if (b.type !== 'tool_use') {
        this.says = b.type === 'text' ? 'talk' : 'think';
        continue;
      }
      this.calls.set(b.id, callOf(b.name, b.input, j.cwd ?? this.state.cwd));
      if (HELPS.has(b.name)) this.helpers.add(b.id);
    }
  }
  /** What the model is told: a prompt, or what came of its tools. */
  private person(j: any, at: number, before: boolean, old: boolean): void {
    const content = j.message?.content;
    const said = textOf(content);
    this.says = 'think';
    if (!j.isMeta) {
      this.going = !/^(?:\[Request interrupted|<local-command-)/.test(said);
      if (said.trim()) this.asks = { id: j.uuid, at };
    }
    if (Array.isArray(content)) {
      for (const r of content) {
        if (r.type === 'tool_result') this.result(r, j.toolUseResult, at, old);
      }
    }
    if (said.startsWith('<task-notification>')) {
      this.helped(said);
    } else if (said.startsWith('[Request interrupted')) {
      this.calls.clear();
      this.ended = false;
    } else if (before && typeof content === 'string') {
      // a new prompt, in what was there before the first look
      this.calls.clear();
      this.files.clear();
    }
  }
  /** Helpers work in the background and report when they are done. */
  private helped(note: string): void {
    const id = /<tool-use-id>([^<]+)/.exec(note)?.[1];
    if (id && !/<status>running/.test(note)) this.helpers.delete(id);
  }
  private result(r: any, more: any, at: number, old: boolean): void {
    const call = this.calls.get(r.tool_use_id);
    this.calls.delete(r.tool_use_id);
    if (!call) return;
    if (HELPS.has(call.tool)) {
      if (!more?.isAsync) this.helpers.delete(r.tool_use_id);
      return;
    }
    if (!old && call.job !== 'ask') {
      this.flash = {
        job: call.job,
        what: `${call.does} ${call.what}`.trim(),
        till: Math.max(call.at, Date.now() - 500) + FLASH,
      };
    }
    if (call.file && !r.is_error) {
      this.files.add(call.file);
      if (!DOCS.test(call.file)) this.wrote = at;
      if (!old) this.writes(call.file, more, r.tool_use_id, at);
      this.agents.wrote = Math.max(this.agents.wrote, at);
    }
    if (call.command && !old) this.did(call, r.tool_use_id, at);
    if (call.job === 'test') this.ran(call, r, more, at, old);
  }
  private writes(file: string, result: unknown, id: string, at: number): void {
    const n = this.agents.dog.wrote(file, this.state.cwd, result, id);
    this.meter?.said(file, n, at);
  }
  /** A command may have written something. */
  private did({ command = '', cwd }: Call, id: string, at: number): void {
    if (this.meter) {
      if (bringsBack(command)) this.meter.spoil();
      this.meter.soon();
    } else if (!this.guest) {
      typed(command).forEach(({ file, content }, i) =>
        this.writes(path.resolve(cwd, file), { type: 'create', content }, `${id} ${i}`, at),
      );
    }
  }

  /** Claude has run a test or the like. When it passes, that counts as if somebody had run it here. When it fails,
   * Claude is probably at it already: that is only told if it still fails when Claude stops. */
  private ran(call: Call, r: any, more: any, at: number, old: boolean): void {
    const there = goThere(call.command!.trim(), call.cwd);
    const b = bare(there.command);
    if (!b || more?.interrupted || more?.backgroundTaskId) return;
    const { output, code } = outcome(r, more, b.hidden);
    if (code === undefined || wasStopped(code)) return;
    this.check = { command: b.command, code, at, turn: this.turn };
    if (old) return;
    this.flash = {
      job: 'test',
      light: code ? 'bad' : 'good',
      what: `${short(b.command, 30)} ${code ? 'fails' : 'passes'}`,
      till: Date.now() + FLASH,
    };
    const id = r.tool_use_id;
    const run: Run = { id, command: b.command, cwd: there.cwd, started: call.at, code, output };
    if (code) {
      this.broken = run;
      return;
    }
    if (this.broken?.command === run.command) this.broken = undefined;
    if (this.agents.wrote <= call.at && !this.guest) this.agents.dog.done(run);
  }

  // ---- what it is doing
  /** What can be said about the code when Claude has stopped: the most important thing first. */
  private report(): string {
    const { check, files } = this;
    const n = files.size;
    const runs = this.runs && 'a command still runs';
    if (!n && check?.turn !== this.turn) return runs || '';
    return [this.tested(), n && `${n} file${n === 1 ? '' : 's'} changed`, runs]
      .filter(Boolean)
      .join(', ');
  }
  private tested(): string {
    const { check, files } = this;
    if (!check) return [...files].some((f) => !DOCS.test(f)) ? 'nothing tested' : '';
    const command = short(check.command, 30);
    if (check.at < this.wrote) return `${command} not run since the last change`;
    return `${command} ${check.code ? 'still fails' : 'passes'}`;
  }
  /** What it asks somebody, and what it needs them for. */
  private question(t: number, call?: Call, helper?: Call): string {
    // a helper that has been at work for a while is the one that asks
    const c = call ?? (helper && (this.asked || t) - helper.at < 1000 ? helper : undefined);
    if (c) return c.job === 'ask' ? c.what : `may it ${c.may} ${c.what}?`;
    return this.state.waitingFor === 'permission prompt' ? 'it wants to do something' : '';
  }
  protected now(t: number): ReturnType<Agent['now']> {
    if (this.over) {
      if (this.stuck) return { job: 'sorry', what: this.stuck };
      const done = this.ended || !this.tail || !this.agents.curious;
      return { job: done ? 'done' : 'rest', what: this.report() };
    }
    const helpers = this.helpers.size;
    const open = [...this.calls.values()];
    const call = open.find((c) => !HELPS.has(c.tool));
    if (this.state.status === 'waiting' && this.busy) {
      return { helpers, job: 'ask', what: this.question(t, call, open[0]) };
    }
    if (this.stuck) return { helpers, job: 'sorry', what: this.stuck };
    if (call && call.job !== 'ask') {
      return { helpers, job: call.job, what: `${call.does} ${call.what}`.trim() };
    }
    const f = this.flash;
    if (f && f.till > t) {
      this.next = f.till;
      return { helpers, job: f.job, light: f.light, what: f.what };
    }
    return {
      helpers,
      job: this.muttering?.startsWith('Compacting') ? 'tidy' : this.says,
      what: '',
    };
  }
}

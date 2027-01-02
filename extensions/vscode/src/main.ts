// The part that is always there. It is small on purpose: it registers a few listeners and then sleeps.
// Everything that takes work is in work.js, which is loaded the first time a check runs, a command fails, the view opens or
// a badge is won, and in agent.js, which is loaded the first time Claude Code or another agent is at work here.
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import type { Agents, Pal, Sign } from './agent';
import { homes, idOf, isSession, projects, sessions, stateOf, watch, watchLogs } from './claude';
import { Diary, isOurs, written } from './diary';
import {
  agentOf,
  Ear,
  Run,
  goThere,
  isCheck,
  isDeaf,
  roundFailed,
  roundOver,
  wasStopped,
} from './ear';
import type { Work } from './work';

/** A place the person was at. */
export interface Place {
  file: string;
  line: number;
  text: string;
  at: number;
  edited?: boolean;
}
export interface Kept {
  places: Place[];
  left: number;
  note?: string;
}

/** A command that runs in a terminal. who: the agent it has started. tap: who hears what an agent shows. */
export interface Shell {
  terminal: vscode.Terminal;
  command: string;
  cwd: string;
  started: number;
  heard: Promise<void>;
  ear: Ear;
  who?: string;
  tap?: (s: string) => void;
}

const COMMANDS = [
  'fetch',
  'changed',
  'takeBack',
  'undoTakeBack',
  'track',
  'back',
  'note',
  'menu',
  'remember',
  'neverMind',
  'toAgent',
  'anotherDog',
  'anotherLook',
  'makeDog',
  'diary',
  'bone',
  'sees',
] as const;
export type Command = (typeof COMMANDS)[number];

export class Dog {
  readonly bar = vscode.window.createStatusBarItem(
    'wanderPets',
    vscode.StatusBarAlignment.Left,
    -10,
  );
  private worker?: Work;
  places: Place[];
  note?: string;
  /** When something was last saved. */
  saved = 0;
  private last?: vscode.TextEditor;
  private left = 0;
  readonly diary: Diary;

  constructor(readonly ctx: vscode.ExtensionContext) {
    const kept = ctx.workspaceState.get<Kept>('trail');
    this.places = kept?.places ?? [];
    this.note = kept?.note;
    this.diary = new Diary(
      ctx.globalStorageUri.fsPath,
      () => vscode.workspace.getConfiguration('wanderPets').get('diary', true),
      (won) => this.dayChanged(won),
    );
    this.bar.name = 'Wander Pets';
    this.quiet();
    this.bar.show();
    this.last = vscode.window.activeTextEditor;
    if (kept?.places.length) this.returned(kept.left);
    if (this.last) this.reads(this.last.document);
  }

  get work(): Work {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (this.worker ??= new (require('./work.js') as typeof import('./work')).Work(this));
  }
  get awake(): boolean {
    return !!this.worker;
  }

  /** Nothing is broken: the status bar says what the agents are doing, if there are any. */
  quiet(): void {
    const { sign, bar } = this;
    const label = sign ? `Wander Pets: ${sign.label}` : 'Wander Pets: nothing is broken';
    bar.text = sign ? `$(wander-pets${sign.call ? '-alert' : ''}) ${sign.text}` : '$(wander-pets)';
    bar.tooltip = join([label, sign ? '' : this.today]);
    bar.accessibilityInformation = { label };
    bar.backgroundColor = sign?.call
      ? new vscode.ThemeColor('statusBarItem.warningBackground')
      : undefined;
    bar.command = sign ? 'wanderPets.toAgent' : 'wanderPets.menu';
  }

  // ---- the diary
  /** The streak and the lines of today, for the status bar. */
  get today(): string {
    const s = this.diary.summary;
    if (!s?.streak) return '';
    const { me, ai } = s.today;
    const number = (n: number) => n.toLocaleString('en');
    return `${number(s.streak)}-day streak. Lines today: ${number(me)} by hand, ${number(ai)} by Claude`;
  }
  dayChanged(won: string[] = []): void {
    const { bar } = this;
    if (bar.command === 'wanderPets.menu' && !bar.backgroundColor && !this.sign) {
      bar.tooltip = join(['Wander Pets: nothing is broken', this.today]);
    }
    if (won.length) this.work.won(won);
    this.worker?.day();
  }
  /** Is this a file that somebody writes line by line? */
  private counts({ uri }: vscode.TextDocument): boolean {
    return (
      (uri.scheme === 'file' || uri.scheme === 'vscode-remote') &&
      isOurs(vscode.workspace.asRelativePath(uri, false))
    );
  }
  /** This file is as somebody else has left it: from here on new lines are written by hand. */
  private reads(doc: vscode.TextDocument): void {
    if (!doc.isDirty && this.counts(doc)) this.diary.look(doc.uri.fsPath, doc);
  }
  saves(doc: vscode.TextDocument): void {
    if (this.counts(doc)) this.diary.saves(doc.uri.fsPath);
  }
  /** Claude has changed a file, or has made one with a command. root: the folder it works in. id: of the call. Says how
   * many lines are new. */
  wrote(file: string, root: string, result: unknown, id: string): number {
    const name = this.near(file)
      ? vscode.workspace.asRelativePath(file, false)
      : path.relative(root, file);
    const ai = isOurs(name) ? written(result) : 0;
    this.diary.add({ ai }, id);
    return ai;
  }

  // ---- the agents
  sign?: Sign;
  private agency?: Agents;
  private watchers: { close(): void }[] = [];
  /** Logs that have grown a moment ago. */
  private grown = new Set<string>();
  /** Folders of Claude Code in which something is still missing. */
  private hopes: { close(): void }[] = [];
  private tried = 0;
  get agents(): Agents {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (this.agency ??= new (require('./agent.js') as typeof import('./agent')).Agents(this));
  }
  get pals(): Pal[] {
    return this.agency?.pals ?? [];
  }
  /** Claude Code keeps a small file for each of its sessions. The first one wakes the part that follows it. again: news
   * of a folder can get lost, so it is looked at anew when somebody comes back. */
  follow(again = false): void {
    const on = vscode.workspace.getConfiguration('wanderPets').get('followAgents', true);
    if (!on) {
      this.unfollow();
      this.agency?.stop();
      this.agency = undefined;
      return;
    }
    if (this.watchers.length && !again) return;
    this.unfollow();
    this.tried = Date.now();
    for (const home of homes(this.claudeHome)) {
      const dir = sessions(home);
      try {
        this.watchers.push(watch(dir, (f) => this.spot(dir, f)));
        this.spotAll(dir);
      } catch {
        /* see hope() */
      }
      this.watchers.push(watchLogs(home, (log) => this.grows(log)));
      this.hope(home);
    }
  }
  /** Claude Code has not been at work with this folder yet: this looks again when something happens where its files
   * will be. */
  private hope(home: string): void {
    const all = [sessions(home), projects(home)].filter((d) => !fs.existsSync(d));
    if (!all.length) return;
    const there = fs.existsSync(home);
    try {
      this.hopes.push(
        watch(there ? home : path.dirname(home), () => {
          if (there ? all.some((d) => fs.existsSync(d)) : fs.existsSync(home)) this.follow(true);
        }),
      );
    } catch {
      /* see seek() */
    }
  }
  /** Somebody does something here. Perhaps there is a Claude Code by now. */
  private seek(): void {
    if (this.hopes.length && Date.now() - this.tried > 5000) this.follow(true);
  }
  private unfollow(): void {
    for (const w of [...this.watchers, ...this.hopes]) w.close();
    this.watchers = [];
    this.hopes = [];
  }
  /** The folder that the extension of Claude Code was told to use, if it was. */
  get claudeHome(): string | undefined {
    const all = vscode.workspace
      .getConfiguration('claudeCode')
      .get<unknown>('environmentVariables');
    if (!Array.isArray(all)) return undefined;
    const v = (all as { name?: unknown; value?: unknown }[]).find(
      (v) => v?.name === 'CLAUDE_CONFIG_DIR',
    )?.value;
    return typeof v === 'string' ? v : undefined;
  }
  private spotAll(dir: string): void {
    fs.readdir(dir, (_, all) => all?.filter(isSession).forEach((f) => this.spot(dir, f)));
  }
  private spot(dir: string, f?: string): void {
    const file = f && path.join(dir, f);
    if (!file) {
      this.spotAll(dir); // not every system says which file it was
    } else if (this.agency) {
      this.agency.spot(file);
    } else if (isSession(file)) {
      void stateOf(file).then((s) => {
        if (s) this.agents.spot(file);
      });
    }
  }
  /** Somebody writes into this log. If no small file tells of the session by now, the log is all there is to go by. */
  private grows(log: string): void {
    if (this.grown.has(log) || this.agency?.knows(idOf(log)!)) return;
    this.grown.add(log);
    setTimeout(() => {
      this.grown.delete(log);
      if (this.watchers.length) this.agents.trail(log);
    }, 2000);
  }
  /** Is this one of the open folders, or in one? */
  near(dir: string): boolean {
    return roots().some((r) => within(r, dir));
  }
  /** Does what happens in this folder belong to this window? That may also be the folder around the open one, and
   * everything if none is open. */
  ours(dir: string): boolean {
    const all = roots();
    return !all.length || all.some((r) => within(r, dir) || within(dir, r));
  }
  /** The view has been opened or closed. */
  looked(on: boolean): void {
    this.looking = on;
    if (on) this.seek();
    this.agency?.looked(on);
  }
  looking = false;
  forget(): void {
    this.unfollow();
    this.agency?.stop();
  }
  /** Something about the agents is new. */
  told(pals: Pal[], sign?: Sign): void {
    const was = this.sign;
    this.sign = sign;
    this.worker?.pack(pals);
    if (sign?.text === was?.text && sign?.label === was?.label) return;
    if (this.worker) this.worker.refresh();
    else if (sign?.call || this.bar.command !== 'wanderPets.back') this.quiet();
  }

  // ---- what runs in the terminals
  private runs = new Map<vscode.TerminalShellExecution, Shell>();
  shells(): Shell[] {
    return [...this.runs.values()];
  }

  started(terminal: vscode.Terminal, e: vscode.TerminalShellExecution): void {
    const there = goThere(e.commandLine.value.trim(), this.folder(e));
    const { command } = there;
    const who = agentOf(command);
    if (
      !command ||
      isDeaf(command) ||
      (who && !vscode.workspace.getConfiguration('wanderPets').get('followAgents', true))
    ) {
      return;
    }
    const run: Shell = {
      ...there,
      terminal,
      who,
      ear: new Ear(),
      started: Date.now(),
      heard: Promise.resolve(),
    };
    this.runs.set(e, run);
    if (!who) {
      this.worker?.running(command);
    } else {
      this.agents.opened(run);
      setTimeout(() => this.follow(true), 3000); // it may have a folder that was not there before
    }
    run.heard = (async () => {
      for await (const s of e.read()) {
        if (run.who) {
          run.tap?.(s);
          continue;
        }
        const before = run.ear.tail();
        run.ear.hear(s);
        if (!roundOver(before, s)) continue;
        const output = run.ear.take();
        const from = run.started;
        run.started = Date.now();
        this.done({ ...there, started: from, code: roundFailed(output) ? 1 : 0, output });
      }
    })().catch(() => undefined);
  }
  async ended(e: vscode.TerminalShellExecution, code: number | undefined): Promise<void> {
    const run = this.runs.get(e);
    const whole = e.commandLine.value.trim();
    this.runs.delete(e);
    if (!run) return;
    if (run.who) {
      this.agency?.closed(run);
      return;
    }
    this.over = { command: whole, at: Date.now() };
    await Promise.race([run.heard, new Promise((ok) => setTimeout(ok, 1000))]);
    if (code === undefined || wasStopped(code)) {
      this.worker?.stopped();
      return;
    }
    this.done({
      command: run.command,
      cwd: run.cwd,
      started: run.started,
      code,
      output: run.ear.take(),
      task: this.task.command === whole && this.task.at > Date.now() - 2500,
    });
  }
  done(run: Run): void {
    const learned = () =>
      this.ctx.workspaceState.get<string[]>('learned', []).includes(run.command);
    if (run.code !== 0) void this.work.failed(run);
    else if (isCheck(run.command) || learned()) void this.work.worked(run);
    else this.worker?.stopped();
  }
  /** A task runs in a terminal too. If that was heard, its output says more than the end of the task does. */
  private over = { command: '', at: 0 };
  private task = { command: '', at: 0 };
  async taskOver(task: vscode.Task, code: number | undefined): Promise<void> {
    if (code === undefined || wasStopped(code)) return;
    const { command, cwd } = commandOf(task);
    const there = goThere(command, cwd);
    const check = isCheck(there.command) || isCheck(task.name) || !!task.group;
    if (!code && !check) return;
    this.task = { command, at: Date.now() };
    const heard = () => this.over.at > Date.now() - 1500 && this.over.command === command;
    for (let i = 0; i < 5 && !heard(); i++) await new Promise((ok) => setTimeout(ok, 100));
    if (heard() && (code || isCheck(there.command))) return;
    const run: Run = { ...there, started: Date.now(), code, output: '', task: true };
    if (code) void this.work.failed(run);
    else void this.work.worked(run);
  }
  private folder(e: vscode.TerminalShellExecution): string {
    return e.cwd?.scheme === 'file' || e.cwd?.scheme === 'vscode-remote'
      ? e.cwd.fsPath
      : (vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '');
  }

  // ---- where the person was. Nothing listens to typing: the place is read when it is left or saved.
  went(to: vscode.TextEditor | undefined): void {
    if (this.last) this.mark(this.last);
    this.last = to;
    this.seek();
    if (to) this.reads(to.document);
    this.worker?.stir();
  }
  stored(doc: vscode.TextDocument): void {
    this.saved = Date.now();
    this.agency?.byHand(doc.uri.fsPath);
    this.worker?.stored(doc);
    if (this.counts(doc)) this.diary.saved(doc.uri.fsPath, doc);
    this.worker?.stir();
    const e = vscode.window.activeTextEditor;
    if (e?.document === doc) this.mark(e, true);
  }
  private mark(e: vscode.TextEditor, edited = false): void {
    const doc = e.document;
    if (doc.uri.scheme !== 'file' && doc.uri.scheme !== 'vscode-remote') return;
    const line = Math.min(e.selection.active.line, Math.max(doc.lineCount - 1, 0));
    const file = doc.uri.fsPath;
    const near = this.places.findIndex((p) => p.file === file && Math.abs(p.line - line) < 12);
    const old = near >= 0 ? this.places.splice(near, 1)[0] : undefined;
    this.places.unshift({
      file,
      line,
      text: doc.isClosed ? (old?.text ?? '') : doc.lineAt(line).text.trim().slice(0, 100),
      at: Date.now(),
      edited: edited || old?.edited,
    });
    this.places.length = Math.min(this.places.length, 12);
  }
  keep(): Thenable<void> {
    const e = vscode.window.activeTextEditor;
    if (e) this.mark(e);
    return this.ctx.workspaceState.update('trail', {
      places: this.places,
      left: Date.now(),
      note: this.note,
    } satisfies Kept);
  }
  focus(on: boolean): void {
    if (on) {
      this.diary.write(); // another window may have written into it, and it may be another day
      this.dayChanged();
      this.follow(true);
    }
    this.agency?.focus(on);
    this.worker?.there(on);
    if (!on) {
      this.left = Date.now();
      void this.keep();
    } else if (this.left) {
      this.returned(this.left);
      this.left = 0;
    }
  }
  private returned(left: number): void {
    const limit = vscode.workspace
      .getConfiguration('wanderPets')
      .get<number>('welcomeBackAfter', 45);
    if (
      !limit ||
      Date.now() - left < limit * 60000 ||
      !this.places.length ||
      this.bar.backgroundColor
    ) {
      return;
    }
    this.bar.text = this.note ? '$(wander-pets) You left a note' : '$(wander-pets) Where was I?';
    this.bar.tooltip = 'Wander Pets: shows where you were before the break';
    this.bar.accessibilityInformation = { label: 'Wander Pets: where was I?' };
    this.bar.command = 'wanderPets.back';
  }
}

const join = (lines: string[]) => lines.filter(Boolean).join('\n');

/** Two names for one folder may differ: macOS and Windows do not care about capitals. */
const plain = (p: string) => {
  const s = p.normalize('NFC');
  return process.platform === 'linux' ? s : s.toLowerCase();
};
function within(root: string, dir: string): boolean {
  const rel = path.relative(plain(root), plain(dir));
  return !/^\.\.(?:[\\/]|$)/.test(rel) && !path.isAbsolute(rel);
}
/** The open folders, by the names they were opened with and by their real ones. */
function roots(): string[] {
  const all = (vscode.workspace.workspaceFolders ?? []).map(({ uri }) => uri.fsPath);
  const real = (p: string) => {
    try {
      return fs.realpathSync.native(p);
    } catch {
      return p;
    }
  };
  return [...new Set([...all, ...all.map(real)])];
}

/** What a task runs, and where. */
function commandOf(task: vscode.Task): { command: string; cwd: string } {
  const x = task.execution;
  const word = (a: string | vscode.ShellQuotedString) => {
    if (typeof a === 'string') return a;
    return /\s/.test(a.value) ? JSON.stringify(a.value) : a.value;
  };
  const line = (...words: (string | vscode.ShellQuotedString | undefined)[]) =>
    words
      .filter((a) => a !== undefined)
      .map(word)
      .join(' ');
  const inShell = x instanceof vscode.ShellExecution;
  const alone = x instanceof vscode.ProcessExecution;
  let command = task.name;
  if (inShell) command = x.commandLine ?? line(x.command, ...(x.args ?? []));
  else if (alone) command = line(x.process, ...x.args);
  const scope =
    typeof task.scope === 'object' ? task.scope : vscode.workspace.workspaceFolders?.[0];
  const folder = scope?.uri.fsPath ?? '';
  const cwd = (inShell || alone ? x.options?.cwd : undefined) ?? '';
  return {
    command: command.trim(),
    cwd: path.resolve(folder, cwd.replace(/\$\{workspaceFolder\}/g, folder)),
  };
}

export function activate(ctx: vscode.ExtensionContext): void {
  const dog = new Dog(ctx);
  const { window, workspace, tasks, commands } = vscode;
  let { focused } = window.state;
  ctx.subscriptions.push(
    dog.bar,
    window.onDidStartTerminalShellExecution((e) => dog.started(e.terminal, e.execution)),
    window.onDidEndTerminalShellExecution((e) => dog.ended(e.execution, e.exitCode)),
    tasks.onDidEndTaskProcess((e) => dog.taskOver(e.execution.task, e.exitCode)),
    window.onDidChangeActiveTextEditor((e) => dog.went(e)),
    window.onDidChangeWindowState((e) => {
      if (e.focused === focused) return;
      focused = e.focused;
      dog.focus(focused);
    }),
    workspace.onWillSaveTextDocument((e) => dog.saves(e.document)),
    workspace.onDidSaveTextDocument((d) => dog.stored(d)),
    workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('wanderPets.followAgents')) dog.follow();
      if (e.affectsConfiguration('claudeCode.environmentVariables')) dog.follow(true);
      if (e.affectsConfiguration('wanderPets.diary')) dog.dayChanged();
    }),
    { dispose: () => dog.forget() },
    window.registerWebviewViewProvider('wanderPets.view', {
      resolveWebviewView: (v) => dog.work.show(v),
    }),
    ...COMMANDS.map((c) => commands.registerCommand(`wanderPets.${c}`, () => dog.work.act(c))),
  );
  dog.follow();
  stop = () => {
    dog.diary.write();
    return dog.keep();
  };
}
let stop: (() => Thenable<void>) | undefined;
export const deactivate = () => stop?.();

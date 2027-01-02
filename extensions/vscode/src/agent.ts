// The coding agents of this window. Claude Code is followed by what it writes down on this computer, see claude.ts, and
// by the word it shows in the terminal; other agents only by what they show there. This part is loaded when there is an
// agent to follow.
import { execFile } from 'child_process';
import * as vscode from 'vscode';
import type { Job } from './calls';
import { idOf, isSession, type State, stateIn, stateOf } from './claude';
import { repoOf, useGit } from './git';
import type { Dog, Shell } from './main';
import { Meter } from './meter';
import type { Agent, Pal } from './pal';
import { Screen } from './screen';
import { Session } from './session';

export type { Pal };
/** What the status bar says about the agents. call: somebody is needed. */
export interface Sign {
  text: string;
  label: string;
  call: boolean;
}

const MINUTE = 60_000;
/** So long an agent waits before the status bar calls, and so long the bar says that one is done. */
const CALLS = 2000;
const TELLS = 8000;
const GONE = 10 * MINUTE;
const GLYPH: Record<Job, string> = {
  think: 'sparkle',
  talk: 'comment',
  read: 'book',
  search: 'search',
  write: 'edit',
  run: 'terminal',
  test: 'beaker',
  web: 'globe',
  plan: 'checklist',
  tidy: 'archive',
  ask: 'bell',
  sorry: 'warning',
  done: 'check',
  rest: 'debug-pause',
};
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
};

export class Agents {
  /** Sessions of Claude Code, by their small file or else their log, and agents by the command that has started them. */
  private sessions = new Map<string, Session>();
  private screens = new Map<Shell, Screen>();
  private due = new Set<string>();
  /** Sessions that are nobody's business. */
  private strange = new Set<string>();
  private reading = Promise.resolve();
  private timer?: NodeJS.Timeout;
  private at = Infinity;
  private sent = '';
  private count = 0;
  pals: Pal[] = [];
  /** When an agent has last changed a file. */
  wrote = 0;
  /** Whether the view is open, and whether the window is in front. */
  looking: boolean;
  focused = vscode.window.state.focused;

  constructor(readonly dog: Dog) {
    this.looking = dog.looking;
  }
  /** The logs are only read if somebody wants to know what is in them. */
  get curious(): boolean {
    const c = vscode.workspace.getConfiguration('wanderPets');
    return this.looking || c.get('remember', true) || c.get('diary', true);
  }

  // ---- who is there
  /** One of the small files of Claude Code has changed. */
  spot(f: string): void {
    if (!isSession(f) || this.due.has(f)) return;
    this.due.add(f);
    setTimeout(() => {
      this.due.delete(f);
      this.reading = this.reading.then(() => this.look(f)).catch(() => undefined);
    }, 25);
  }
  private async look(f: string): Promise<void> {
    const s = await stateOf(f);
    let x = this.sessions.get(f);
    if (!s) {
      if (x) {
        x.stop();
        this.sessions.delete(f);
        this.changed();
      }
      return;
    }
    if (!x) {
      const shell = this.shellOf(s);
      if (!alive(s.pid)) return;
      const guest = !shell && !this.dog.ours(s.cwd) && !(await startedHere(s.pid));
      if (guest && s.kind && s.kind !== 'interactive') {
        this.strange.add(s.sessionId); // a program that uses Claude for itself
        return;
      }
      x = new Session(this, s, shell, guest);
      this.sessions.set(f, x);
      if (shell) this.opened(shell).session = x;
    }
    x.told(s);
    this.lose(s.sessionId, x);
    this.changed();
  }
  knows(id: string): boolean {
    return this.strange.has(id) || [...this.sessions.values()].some((x) => x.from.sessionId === id);
  }
  /** Something works that no small file tells of. Its log does. */
  trail(log: string): void {
    this.reading = this.reading.then(() => this.take(log)).catch(() => undefined);
  }
  private async take(log: string): Promise<void> {
    if (this.knows(idOf(log)!)) return;
    const s = await stateIn(log);
    if (!s) return;
    const shell = this.dog
      .shells()
      .find((r) => r.who === 'Claude' && r.cwd === s.cwd && !this.screens.get(r)?.session);
    const guest = !shell && !this.dog.ours(s.cwd);
    if (guest && !/^(?:cli|claude-vscode)$/.test(s.entrypoint ?? 'cli')) {
      this.strange.add(s.sessionId);
      return;
    }
    const x = new Session(this, s, shell, guest);
    this.sessions.set(log, x);
    if (shell) this.opened(shell).session = x;
    x.told(s);
  }
  /** A session that was only known by its log is not needed any more: there is a small file after all, or its terminal
   * is free. */
  private lose(id: string, but?: Session): void {
    for (const [f, x] of this.sessions) {
      if (x === but || x.from.pid || x.from.sessionId !== id) continue;
      x.stop();
      this.sessions.delete(f);
      for (const y of this.screens.values()) if (y.session === x) y.session = but;
    }
  }
  /** The terminal a session was started in: the command that began a moment before it. It may be another name that the
   * person has given to Claude Code. */
  private shellOf(s: State): Shell | undefined {
    const fits = (r: Shell) => {
      const after = s.startedAt - r.started;
      return (
        !this.screens.get(r)?.session &&
        after > -500 &&
        (r.who ? r.who === 'Claude' && after < 20_000 : r.cwd === s.cwd && after < 4000)
      );
    };
    return this.dog
      .shells()
      .filter(fits)
      .sort((a, b) => +!!b.who - +!!a.who || b.started - a.started)[0];
  }
  /** An agent was started in a terminal. */
  opened(shell: Shell): Screen {
    let x = this.screens.get(shell);
    if (x) return x;
    shell.who ??= 'Claude';
    x = new Screen(this, shell, ++this.count);
    this.screens.set(shell, x);
    return x;
  }
  closed(shell: Shell): void {
    const x = this.screens.get(shell);
    x?.stop();
    this.screens.delete(shell);
    if (x?.session && !x.session.from.pid) this.lose(x.session.from.sessionId);
    this.changed();
  }

  looked(on: boolean): void {
    this.looking = on;
    if (!on) return;
    for (const x of this.sessions.values()) x.listen();
    this.sent = '';
    this.changed();
  }
  focus(on: boolean): void {
    this.focused = on;
    if (!on) return;
    for (const x of this.all()) if (x.over) x.seen ||= Date.now();
    this.changed();
  }
  stop(): void {
    clearTimeout(this.timer);
    for (const x of [...this.sessions.values(), ...this.screens.values()]) x.stop();
    for (const m of this.meters.values()) m.stop();
    this.dog.told([], undefined);
  }

  // ---- the lines they write without saying so
  /** By the folder of the repository. */
  private meters = new Map<string, Meter>();
  /** The one for a folder, if that has git and somebody wants to know. */
  private async meter(cwd: string): Promise<Meter | undefined> {
    const { workspace } = vscode;
    if (!workspace.isTrusted || !workspace.getConfiguration('wanderPets').get('diary', true)) {
      return undefined;
    }
    useGit([workspace.getConfiguration('git').get<string | string[]>('path')].flat()[0] || 'git');
    const r = await repoOf(cwd, '');
    if (!r) return undefined;
    let m = this.meters.get(r.root);
    if (!m) {
      const all = () => [...this.sessions.values()].filter((x) => x.meter === m && x.busy);
      m = new Meter(
        r,
        (ai) => this.dog.diary.add({ ai }),
        async () => void (await Promise.all(all().map((x) => x.caughtUp()))),
      );
      this.meters.set(r.root, m);
    }
    return m;
  }
  /** A turn has begun. */
  async measure(x: Session): Promise<void> {
    if (x.guest) return; // the window with that project does it
    x.meter ??= await this.meter(x.from.cwd);
    const { meter } = x;
    if (!meter) return;
    const alone = ![...this.sessions.values()].some((y) => y !== x && y.meter === meter && y.busy);
    if (alone && x.busy) meter.begin();
  }
  /** A turn is over. */
  async measured({ meter }: Session): Promise<void> {
    await meter?.count(![...this.sessions.values()].some((y) => y.meter === meter && y.busy));
  }
  /** Somebody has saved this file. */
  byHand(file: string): void {
    for (const m of this.meters.values()) m.byHand(file);
  }

  // ---- what is told about them
  private all(): Agent[] {
    // what the terminal shows says more than a log alone
    const screens = [...this.screens.values()].filter(
      ({ session, turn }) => !session?.known && (turn || !session?.turn),
    );
    const shown = new Set(screens.map((x) => x.session));
    return [...[...this.sessions.values()].filter((x) => !shown.has(x)), ...screens];
  }
  /** Something is new, or will be at that time. */
  changed(at = Date.now() + 50): void {
    if (at >= this.at) return;
    clearTimeout(this.timer);
    this.at = at;
    this.timer = setTimeout(
      () => {
        this.at = Infinity;
        this.tell();
      },
      Math.max(at - Date.now(), 0),
    );
  }
  private tell(): void {
    const t = Date.now();
    let next = this.visit(t);
    const all: Seen[] = [];
    for (const x of this.all()) {
      const p = x.pal(t);
      if (!p) continue;
      all.push({ x, p });
      for (const at of [x.next, x.asked && x.asked + CALLS, x.over && x.seen && x.seen + TELLS]) {
        if (at > t) next = Math.min(next, at);
      }
    }
    // the dog has time for those in other projects when nobody is at work in this one
    const own = all.filter(({ x }) => !x.guest);
    const seen = own.length ? own : all.filter(({ x }) => !x.over || x.over + TELLS > t);
    for (const { x } of own.length ? [] : seen) if (x.over) next = Math.min(next, x.over + TELLS);
    if (next < Infinity) this.changed(Math.max(next, t + 50));
    this.pals = seen.map((a) => a.p);
    const sign = signOf(own, t);
    const news = JSON.stringify([this.pals, sign]);
    if (news === this.sent) return;
    this.sent = news;
    this.dog.told(this.pals, sign);
  }
  /** A session that was killed leaves its small file behind. Returns when to look again. */
  private visit(t: number): number {
    let next = Infinity;
    for (const [f, x] of this.sessions) {
      if (!x.busy) {
        // nobody says when one is closed that is only known by its log
        if (x.from.pid || !x.over) continue;
        if (t - x.over < GONE) {
          next = Math.min(next, x.over + GONE);
        } else {
          x.stop();
          this.sessions.delete(f);
        }
        continue;
      }
      if (t - x.checked >= MINUTE) {
        x.checked = t;
        if (x.from.pid && !alive(x.from.pid)) {
          x.stop();
          this.sessions.delete(f);
          continue;
        }
        x.read();
      }
      if (x.sends) x.meter?.soon(); // helpers do not say when they write something
      next = Math.min(next, x.checked + MINUTE);
    }
    return next;
  }

  // ---- how to get to them
  /** Goes to an agent: the one with this name, or else one that needs somebody, or one that is at work. */
  async go(id?: string): Promise<void> {
    const rank = (p: Pal) => {
      if (p.job === 'ask') return 0;
      return p.took === undefined ? 1 : 2;
    };
    const first = id ?? [...this.pals].sort((a, b) => rank(a) - rank(b))[0]?.id;
    const x = this.all().find((x) => x.id === first);
    if (!x) return;
    const s = x instanceof Session ? x.from : undefined;
    const terminal = x.shell?.terminal ?? (s && (await terminalOf(s.pid)));
    if (terminal) {
      terminal.show();
      return;
    }
    const all =
      s?.entrypoint === 'claude-vscode'
        ? (vscode.extensions.getExtension('anthropic.claude-code')?.packageJSON?.contributes
            ?.commands as { command: string }[] | undefined)
        : undefined;
    const panel = all?.find((c) => c.command.endsWith('.focus'));
    if (panel) {
      await vscode.commands.executeCommand(panel.command);
    } else {
      vscode.window.setStatusBarMessage(
        `Wander Pets: ${x.title || x.who} does not run in a terminal of this window.`,
        5000,
      );
    }
  }
}

interface Seen {
  x: Agent;
  p: Pal;
}
/** What the status bar says: in words when somebody is needed or one is done, otherwise in small signs. */
function signOf(seen: Seen[], t: number): Sign | undefined {
  const calls = seen.filter(({ x, p }) => p.job === 'ask' && t - x.asked >= CALLS).map((a) => a.p);
  if (calls.length) {
    const text = calls.length > 1 ? `${calls.length} agents need you` : `${calls[0].who} needs you`;
    return { text, label: calls[0].what ? `${text}: ${calls[0].what}` : text, call: true };
  }
  const busy = seen.filter(({ x }) => !x.over).map((a) => a.p);
  if (busy.length) {
    return {
      text: busy
        .slice(0, 3)
        .map((p) => `$(${GLYPH[p.job]})`)
        .join(' '),
      label: busy.map((p) => `${p.title || p.who}: ${p.what || 'at work'}`).join('\n'),
      call: false,
    };
  }
  const over = seen.find(
    ({ x, p }) => (p.job === 'done' || p.job === 'sorry') && (!x.seen || t - x.seen < TELLS),
  )?.p;
  if (!over) return undefined;
  const is = over.job === 'done' ? 'is done' : 'is stuck';
  return {
    text: `${over.who} ${is}`,
    label: `${over.title || over.who} ${is}${over.what ? `: ${over.what}` : ''}`,
    call: false,
  };
}

/** The terminal in which a process runs, if it was there before this window was opened again. */
async function terminalOf(pid: number, line = family(pid)): Promise<vscode.Terminal | undefined> {
  const shells = new Map<number, vscode.Terminal>();
  for (const t of vscode.window.terminals) {
    const p = await t.processId;
    if (p) shells.set(p, t);
  }
  if (!shells.size) return undefined;
  return (await line).map((p) => shells.get(p)).find(Boolean);
}
/** A process, the one that has started it, and so on. */
async function family(pid: number): Promise<number[]> {
  const list = 'Get-CimInstance Win32_Process | % { "$($_.ProcessId) $($_.ParentProcessId)" }';
  const [program, args]: [string, string[]] =
    process.platform === 'win32'
      ? ['powershell.exe', ['-NoProfile', '-Command', list]]
      : ['ps', ['-axo', 'pid=,ppid=']];
  const rows = await new Promise<string>((ok) =>
    execFile(program, args, { windowsHide: true, timeout: 15000 }, (e, out) => ok(e ? '' : out)),
  );
  const parent = new Map(
    rows.split('\n').map((r) => r.trim().split(/\s+/).map(Number) as [number, number]),
  );
  const all = [];
  for (let p: number | undefined = pid; p && all.length < 9; p = parent.get(p)) all.push(p);
  return all;
}
/** Was it started in this window, in a terminal or by the extension of Claude Code? */
async function startedHere(pid: number): Promise<boolean> {
  const line = family(pid);
  return (await line).includes(process.pid) || !!(await terminalOf(pid, line));
}

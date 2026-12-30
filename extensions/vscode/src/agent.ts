// The coding agents of this window. Claude Code is followed by what it writes down on this computer, see claude.ts, and
// by the word it shows in the terminal; other agents only by what they show there. This part is loaded when there is an
// agent to follow.
import { execFile } from 'child_process';
import * as vscode from 'vscode';
import type { Job } from './calls';
import { isSession, State, stateOf } from './claude';
import type { Dog, Shell } from './main';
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
  /** Sessions of Claude Code, by the name of their small file, and agents by the command that has started them. */
  private sessions = new Map<string, Session>();
  private screens = new Map<Shell, Screen>();
  /** Sessions in other folders, and when they were looked at. */
  private foreign = new Map<string, number>();
  private due = new Set<string>();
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
  /** One of the small files of Claude Code has changed. Without a name: any of them may have. */
  spot(f?: string): void {
    if (!f) {
      for (const known of this.sessions.keys()) this.spot(known);
      return;
    }
    if (!isSession(f) || this.due.has(f) || (this.foreign.get(f) ?? 0) > Date.now() - 10_000) {
      return;
    }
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
      this.foreign.delete(f);
      if (x) {
        x.stop();
        this.sessions.delete(f);
        this.changed();
      }
      return;
    }
    if (!x) {
      const shell = this.shellOf(s);
      if (!shell && !this.dog.near(s.cwd)) {
        this.foreign.set(f, Date.now());
        return;
      }
      if (!alive(s.pid)) return;
      x = new Session(this, s, shell);
      this.sessions.set(f, x);
      if (shell) this.opened(shell).session = x;
    }
    x.told(s);
    this.changed();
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
    this.screens.get(shell)?.stop();
    this.screens.delete(shell);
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
    this.dog.told([], undefined);
  }

  // ---- what is told about them
  private all(): Agent[] {
    return [
      ...this.sessions.values(),
      ...[...this.screens.values()].filter((x) => !x.session?.known),
    ];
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
    const seen: Seen[] = [];
    for (const x of this.all()) {
      const p = x.pal(t);
      if (!p) continue;
      seen.push({ x, p });
      for (const at of [x.next, x.asked && x.asked + CALLS, x.over && x.seen && x.seen + TELLS]) {
        if (at > t) next = Math.min(next, at);
      }
    }
    if (next < Infinity) this.changed(Math.max(next, t + 50));
    this.pals = seen.map((a) => a.p);
    const sign = signOf(seen, t);
    const all = JSON.stringify([this.pals, sign]);
    if (all === this.sent) return;
    this.sent = all;
    this.dog.told(this.pals, sign);
  }
  /** A session that was killed leaves its small file behind. Returns when to look again. */
  private visit(t: number): number {
    let next = Infinity;
    for (const [f, x] of this.sessions) {
      if (!x.busy) continue;
      if (t - x.checked >= MINUTE) {
        x.checked = t;
        if (!alive(x.from.pid)) {
          x.stop();
          this.sessions.delete(f);
          continue;
        }
      }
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
async function terminalOf(pid: number): Promise<vscode.Terminal | undefined> {
  const shells = new Map<number, vscode.Terminal>();
  for (const t of vscode.window.terminals) {
    const p = await t.processId;
    if (p) shells.set(p, t);
  }
  if (!shells.size || process.platform === 'win32') return undefined;
  const rows = await new Promise<string>((ok) =>
    execFile('ps', ['-axo', 'pid=,ppid='], (e, out) => ok(e ? '' : out)),
  );
  const parent = new Map(
    rows.split('\n').map((r) => r.trim().split(/\s+/).map(Number) as [number, number]),
  );
  for (let p: number | undefined = pid, i = 0; p && i < 9; p = parent.get(p), i++) {
    if (shells.has(p)) return shells.get(p);
  }
  return undefined;
}

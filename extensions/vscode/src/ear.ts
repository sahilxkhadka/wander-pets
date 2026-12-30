// The ear: what a command printed, but never more of it than is needed. A tool may print gigabytes.
import * as os from 'os';
import * as path from 'path';

export interface Run {
  command: string;
  cwd: string;
  started: number;
  code: number;
  output: string;
  /** It was a task: its errors may be in the Problems list. */
  task?: boolean;
  /** An agent has run it: other windows may hear of it too, under this name. */
  id?: string;
}

const START = 32 * 1024;
const END = 256 * 1024;
const cut = (s: string) => Buffer.from(s).toString(); // a piece of a long string would keep all of it in memory

export class Ear {
  private start = '';
  private parts: string[] = [];
  private size = 0;

  hear(s: string): void {
    if (this.start.length < START) {
      const n = START - this.start.length;
      this.start += s.length > n ? cut(s.slice(0, n)) : s;
      if (s.length <= n) return;
      s = s.slice(n);
    }
    if (s.length > END) s = cut(s.slice(-END));
    this.parts.push(s);
    this.size += s.length;
    while (this.size - this.parts[0].length > END) this.size -= this.parts.shift()!.length;
  }
  /** The last few letters, to notice words that came in two halves. */
  tail(): string {
    return (this.parts.length ? this.parts[this.parts.length - 1] : this.start).slice(-80);
  }
  /** Everything kept so far. The ear is empty afterwards. */
  take(): string {
    const all = this.start + this.parts.join('');
    this.start = '';
    this.parts = [];
    this.size = 0;
    return all;
  }
}

/** "cd app && npm test" is npm test, in app. */
export function goThere(command: string, cwd: string): { command: string; cwd: string } {
  const windows = process.platform === 'win32';
  const word = windows ? /[^\s;&|<>$`"']+/ : /(?:[^\s;&|<>$`"'\\]|\\.)+/;
  const cd = new RegExp(
    `^cd\\s+(?:/d\\s+)?(?:"([^"$\`]+)"|'([^']+)'|(${word.source}))\\s*(?:&&|;)\\s*(?=\\S)`,
  );
  for (let m = cd.exec(command); m; m = cd.exec(command)) {
    const to = m[1] ?? m[2] ?? (windows ? m[3] : m[3].replace(/\\(.)/g, '$1'));
    cwd = path.resolve(cwd, to.replace(/^~(?=$|[\\/])/, os.homedir()));
    command = command.slice(m[0].length);
  }
  return { command, cwd };
}

/** Commands that say whether the code is in order. When one of them passes, the dog remembers the code. */
const CHECK =
  /(?:^|[\s;&|/:_-])(?:tests?|specs?|check|build|lint|type-?check|verify|validate|tsc|vue-tsc|jest|vitest|mocha|ava|karma|cypress|playwright|eslint|biome|stylelint|pytest|py\.test|tox|nox|unittest|mypy|pyright|ruff|flake8|pylint|rspec|minitest|rake|rubocop|phpunit|pest|phpstan|psalm|gradlew?|mvnw?|ant|sbt|ctest|make|ninja|bazel|vet|clippy|analyze|compile|javac|rustc|gcc|g\+\+|clang(?:\+\+)?)(?=$|[\s;&|:])/;
const NO_CHECK =
  /(?:^|\s)(?:install|add|init|create|publish|update|upgrade|uninstall|remove|deploy|--version|--help|-h|clean)(?=\s|$)|^(?:git|cat|ls|less|echo|cd|rm|cp|mv|mkdir|touch|which|man|grep|rg|find|code|docker|kubectl|curl|ssh|sudo)\s/;
export const isCheck = (command: string) => CHECK.test(command) && !NO_CHECK.test(command);

/** What a command is without that which only shortens what it prints: "npm test 2>&1 | tail -20" is npm test. hidden:
 * its exit code can't be seen, because it is that of another program. Nothing where there are several commands, or
 * where nobody waits for the end. */
export function bare(command: string): { command: string; hidden: boolean } | undefined {
  command = command
    .trim()
    .replace(/^set -\S*(?: pipefail)?\s*(?:;|&&)\s*/, '')
    .replace(/^timeout\s+(?:-[ks]\s+\S+\s+|-\S+\s+)*\S+\s+/, '');
  const words = command.replace(/(["'])(?:\\.|(?!\1)[^\\])*\1/g, (q) => 'q'.repeat(q.length));
  const at = words.search(/\s*(?:\n|;|\|\||\|&?|&>|\d?>|&&\s*(?:echo|true|:)(?=\s|$))/);
  if (/(?:^|[^&>|])&(?![&>])/.test(words)) return undefined;
  if (at < 0) return { command, hidden: false };
  const rest = words.slice(at).replace(/\s*(?:\d?>{1,2}|&>)\s*&?[^\s;|&]+/g, '');
  if (
    !/^(?:\s*\|&?\s*(?:tail|head|e?grep|rg|sed|awk|tee|cat|less|sort|uniq|wc|cut|tr|column|jq)\b[^|;&\n]*|\s*(?:;|\|\||&&)\s*(?:(?:echo|tail|head|cat|e?grep)\b[^|;&\n]*|true|:))*\s*;?\s*$/.test(
      rest,
    )
  ) {
    return undefined;
  }
  return { command: command.slice(0, at), hidden: /\||;\s*\S/.test(rest) };
}

/** Programs that take over the terminal. Nothing they show is an error to fetch. */
const FULL_SCREEN =
  /^(?:\S*\/)?(?:n?vim?|nano|emacs|micro|helix|hx|less|more|most|man|h?top|btop|ssh|mosh|telnet|tmux|screen|zellij|fzf|tig|lazygit|lazydocker|k9s|watch|psql|mysql|sqlite3|redis-cli|mongosh|irb)(?=\s|$)/;
export const isDeaf = (command: string) => FULL_SCREEN.test(command);

/** Coding agents one talks to in the terminal, by the command that starts them. */
const AGENTS: Record<string, string> = {
  claude: 'Claude',
  codex: 'Codex',
  gemini: 'Gemini',
  aider: 'Aider',
  opencode: 'opencode',
  'cursor-agent': 'Cursor',
  copilot: 'Copilot',
  goose: 'Goose',
  amp: 'Amp',
  qwen: 'Qwen',
  crush: 'Crush',
  droid: 'Droid',
  auggie: 'Auggie',
};
const AGENT = new RegExp(
  `^(?:\\w+=\\S*\\s+)*(?:(?:npx|bunx|pnpx|(?:pnpm|yarn) dlx)\\s+(?:-\\S+\\s+)*)?(?:\\S*[\\\\/])?(${Object.keys(AGENTS).join('|')})(?:-code|-cli)?(?:@\\S+)?(?:\\.(?:cmd|exe|ps1))?(?=\\s|$)(?!\\s+(?:exec|run|mcp|update|upgrade|doctor|login|logout|config|install|--version|-v|--help|-h)(?=\\s|$))(?!.*\\s(?:-p|--print)(?=\\s|$))`,
);
/** The name of the agent that a command starts, if it stays to be talked to. */
export const agentOf = (command: string): string | undefined =>
  AGENTS[AGENT.exec(command)?.[1] ?? ''];

/** What a tool says that stays and runs again after every save. */
const ROUND =
  /(?:[Ww]atching|[Ww]aiting) for (?:file )?changes|Watch Usage|Press .{0,12}(?:h|w).{0,12} (?:to show help|to show more options)/;
export const roundOver = (before: string, s: string) =>
  ROUND.test(before + (s.length > 4096 ? s.slice(-4096) : s));
export const roundFailed = (s: string) =>
  /\bFAIL(?:ED)?\b|\b[1-9]\d* (?:tests? )?fail(?:ed|ing)\b|Found [1-9]\d* errors?|app crashed/.test(
    s,
  );
/** What a check prints, where its exit code can't be seen: true if all is well, false if not, and nothing if that is
 * not clear. */
export function saysPassed(s: string): boolean | undefined {
  if (
    roundFailed(s) ||
    /\bfail [1-9]\d*\b|\b[1-9]\d* (?:errors?|failures?|problems?)\b|\berror(?: TS\d|\[E\d)|\bnpm (?:ERR!|error)|failures?=[1-9]|^Traceback|panicked at|BUILD FAIL/m.test(
      s,
    )
  ) {
    return false;
  }
  return (
    /\b[1-9]\d* (?:tests? |specs? |examples? )?pass(?:ed|ing)\b|\bpass [1-9]\d*\b|\b0 (?:failed|failures|errors|problems)\b|\b[Nn]o (?:issues|errors|problems)(?: were)? found|\bAll (?:checks|files) pass|BUILD SUCCESS|^ok\s+\S+\s+[\d.]+s|^OK \(/m.test(
      s,
    ) || undefined
  );
}

/** Stopped by the person (Ctrl+C and the like), which says nothing about the code. */
export const wasStopped = (code: number) =>
  code === 130 ||
  code === 137 ||
  code === 143 ||
  code === 129 ||
  code === -1073741510 ||
  code === 3221225786;

// What an agent does with a tool, in words: "reads cart.js", "runs npm test", "may it change README.md?".
import * as path from 'path';
import { bare, goThere, isCheck } from './ear';

export type Job =
  | 'think'
  | 'read'
  | 'search'
  | 'write'
  | 'run'
  | 'test'
  | 'web'
  | 'plan'
  | 'tidy'
  | 'talk'
  | 'ask'
  | 'sorry'
  | 'done'
  | 'rest';
/** does and what: "runs", "npm test". may: the same in a question, "may it run npm test?". */
export interface Call {
  tool: string;
  job: Job;
  does: string;
  may: string;
  what: string;
  at: number;
  cwd: string;
  command?: string;
  file?: string;
}
type Make = (job: Job, does: string, may: string, what?: unknown, more?: Partial<Call>) => Call;

/** Tools that send somebody else. */
export const HELPS = new Set(['Agent', 'Task']);

export const short = (s: string, n = 48) => {
  s = s.replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
};
const host = (url: string) => /^(?:\w+:\/\/)?(?:www\.)?([^/\s"':?#]+)/.exec(url)?.[1] ?? url;

/** input: what the agent gives the tool, as it stands in the log. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function callOf(tool: string, input: any, cwd: string): Call {
  const call: Make = (job, does, may, what = '', more = {}) => ({
    tool,
    job,
    does,
    may,
    what: short(String(what ?? '')),
    at: Date.now(),
    cwd,
    ...more,
  });
  const file = String(input?.file_path ?? input?.notebook_path ?? input?.path ?? '');
  const name = path.basename(file);
  switch (tool) {
    case 'Bash':
    case 'PowerShell':
      return shellCall(String(input?.command ?? ''), cwd, call);
    case 'Read':
    case 'NotebookRead':
      return call('read', 'reads', 'read', name);
    case 'Edit':
    case 'Write':
    case 'MultiEdit':
    case 'NotebookEdit':
      return call('write', 'writes', 'change', name, { file });
    case 'Grep':
    case 'Glob':
      return call('search', 'looks for', 'look for', input?.pattern);
    case 'ToolSearch':
      return call('search', 'looks for', 'look for', 'a tool');
    case 'WebSearch':
      return call('web', 'searches the web for', 'search the web for', input?.query);
    case 'WebFetch':
      return call('web', 'looks at', 'look at', host(String(input?.url ?? '')));
    case 'AskUserQuestion':
      return call('ask', 'asks', 'ask', input?.questions?.[0]?.question ?? 'a question');
    case 'ExitPlanMode':
      return call('ask', 'has', 'have', 'a plan for you to read');
    case 'EnterPlanMode':
    case 'TodoWrite':
    case 'TaskCreate':
    case 'TaskUpdate':
    case 'TaskList':
    case 'TaskGet':
      return call('plan', 'makes', 'make', 'a plan');
    case 'Agent':
    case 'Task':
      return call('think', 'sends', 'send', 'a helper');
    case 'Skill':
      return call('read', 'uses', 'use', input?.skill);
  }
  const server = /^mcp__(.+?)__/.exec(tool)?.[1].replace(/_/g, ' ');
  return call(
    server && /browser|chrome|playwright|puppeteer|web/i.test(server) ? 'web' : 'run',
    'uses',
    'use',
    server ?? tool,
  );
}

/** A command line. Agents read and search with commands too. */
function shellCall(whole: string, cwd: string, call: Make): Call {
  const { command } = goThere(whole.trim(), cwd);
  const line = (bare(command)?.command ?? command).replace(/^(?:\w+=\S*\s+)+/, '').split('\n')[0];
  const more = { command: whole };
  if (isCheck(line)) return call('test', 'runs', 'run', line, more);
  const grep = /^(?:e?grep|rg|ag|ack|git grep)\s+(?:-\S+\s+)*(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(
    line,
  );
  if (grep) return call('search', 'looks for', 'look for', grep[1] ?? grep[2] ?? grep[3], more);
  const file = /^(?:cat|head|tail|less|bat|nl|wc|jq|sed -n)\s.*?([^\s/\\"']+\.\w+)["']?$/.exec(
    line,
  );
  if (file) return call('read', 'reads', 'read', file[1], more);
  const url = /^(?:curl|wget)\s.*?(\w+:\/\/\S+)/.exec(line);
  if (url) return call('web', 'looks at', 'look at', host(url[1]), more);
  return call(
    /^(?:ls|find|fd|tree|git (?:log|show|diff|status|blame))\b/.test(line) ? 'search' : 'run',
    'runs',
    'run',
    line,
    more,
  );
}

// What agents showed in a real terminal, played again with a clock moved by hand. heard/ holds one line for each time
// they wrote something: the second, and the text. Codex 0.180, Gemini 0.74 and Claude Code, with pretend models.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Agents } from '../src/agent.ts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function play(file, who) {
  const start = Date.now();
  const seen = [];
  const shell = { who, command: who, cwd: '/x', started: start };
  const agents = new Agents({
    looking: true,
    shells: () => [shell],
    near: () => true,
    done() {},
    diary: { add() {} },
    told([pal]) {
      const { job = 'gone', title, word, what, old } = pal ?? {};
      const now = { job, title, word, what, old: !!old };
      const last = seen.at(-1);
      if (last && Object.keys(now).every((key) => now[key] === last[key])) return;
      seen.push({ ...now, at: (Date.now() - start) / 1000 });
    },
  });
  agents.opened(shell);
  for (const line of readFileSync(join(import.meta.dirname, 'heard', file), 'utf8').split('\n')) {
    if (!line) continue;
    const [second, text] = JSON.parse(line);
    vi.advanceTimersByTime(Math.max(start + second * 1000 - Date.now(), 0));
    shell.tap(text);
  }
  vi.advanceTimersByTime(60_000);
  const end = seen.at(-1);
  vi.advanceTimersByTime(6 * 60_000);
  agents.closed(shell);
  vi.advanceTimersByTime(1000);
  const jobs = seen.map((s) => s.job).filter((job, i, all) => job !== all[i - 1]);
  return { seen, end, jobs, done: seen.find((s) => s.job === 'done')?.at };
}

describe('an agent in the terminal', () => {
  it('Codex works, runs a test, is done', () => {
    const { seen, end, jobs, done } = play('codex.jsonl', 'Codex');
    expect(jobs).toEqual(['think', 'test', 'done', 'gone']);
    expect(seen).toContainEqual(expect.objectContaining({ job: 'test', what: 'runs npm test' }));
    expect(done).toBeLessThan(11.3); // its title says at once that it has stopped
    expect(end).toMatchObject({ job: 'done', title: 'Fix the total', old: true });
  });

  it('Codex asks for permission, and somebody says no', () => {
    const { seen, jobs, done } = play('codex-ask.jsonl', 'Codex');
    expect(jobs.filter((job) => job !== 'run')).toEqual(['think', 'ask', 'done', 'gone']);
    expect(seen).toContainEqual(
      expect.objectContaining({
        job: 'ask',
        title: 'Install it',
        what: 'may it run npm install left-pad?',
      }),
    );
    expect(done).toBeLessThan(16.6);
  });

  it('Gemini works, asks, works again, is done', () => {
    const { seen, jobs, done } = play('gemini.jsonl', 'Gemini');
    expect(jobs.filter((job) => job !== 'test')).toEqual(['think', 'ask', 'done', 'gone']);
    expect(seen).toContainEqual(
      expect.objectContaining({ job: 'ask', what: 'may it run npm test?' }),
    );
    expect(done).toBeLessThan(20.6);
  });

  it('Claude Code, from the time before it wrote down what it does', () => {
    const { seen, jobs } = play('claude-old.jsonl', 'Claude');
    expect(jobs[0]).toBe('think');
    expect(jobs).toContain('ask');
    expect(jobs.slice(-2)).toEqual(['done', 'gone']);
    expect(seen).toContainEqual(expect.objectContaining({ job: 'think', word: 'Simmering' }));
  });
});

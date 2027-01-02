// Sessions of Claude Code, as they stand in its folder: a small file with the state, and the log.
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Agents } from '../src/agent.ts';
import { playground, write } from './lib.js';

const HERE = playground();
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ID = '01234567-89ab-cdef-0123-456789abcdef';
let n = 0;
let agents;
afterEach(() => agents.stop());

/** A Claude Code in a folder. state: what else is in the small file. ours: does the folder belong to this window? */
function claude(state, { ours = true, log = true } = {}) {
  const home = join(HERE, `home-${++n}`);
  const cwd = join(HERE, `shop-${n}`);
  const file = join(home, 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'), `${ID}.jsonl`);
  const added = [];
  const told = { pals: [], sign: undefined };
  mkdirSync(cwd, { recursive: true });
  agents = new Agents({
    looking: true,
    shells: () => [],
    ours: () => ours,
    wrote(name, root, result, id) {
      added.push({ wrote: name, id });
      return 1;
    },
    done() {},
    diary: { add: (add, id) => added.push({ ...add, id }) },
    told: (pals, sign) => Object.assign(told, { pals, sign }),
  });
  const say = (more) => {
    write(join(home, 'sessions'), {
      [`${process.ppid}.json`]: JSON.stringify({
        pid: process.ppid,
        sessionId: ID,
        cwd,
        startedAt: 1,
        kind: 'interactive',
        entrypoint: 'claude-vscode',
        ...state,
        ...more,
      }),
    });
    agents.spot(join(home, 'sessions', `${process.ppid}.json`));
  };
  const logs = (...lines) => {
    mkdirSync(join(file, '..'), { recursive: true });
    for (const l of lines) {
      const at = { timestamp: new Date().toISOString(), uuid: `u${added.length}`, cwd };
      appendFileSync(file, `${JSON.stringify({ ...at, ...l })}\n`);
    }
  };
  if (log) logs({ type: 'user', message: { content: 'Long ago' } }, says('end_turn', 'Yes.'));
  return { cwd, file, say, logs, told, added, job: () => told.pals[0]?.job };
}
const says = (stop_reason, text) => ({
  type: 'assistant',
  message: { stop_reason, content: [{ type: 'text', text }] },
});
const uses = (name, input) => ({
  type: 'assistant',
  message: {
    stop_reason: 'tool_use',
    content: [{ type: 'tool_use', id: `t-${name}`, name, input }],
  },
});
const gets = (name, toolUseResult) => ({
  type: 'user',
  message: { content: [{ type: 'tool_result', tool_use_id: `t-${name}`, content: 'ok' }] },
  toolUseResult,
});
const asks = { type: 'user', message: { content: [{ type: 'text', text: 'Fix it' }] } };
const until = (f) => expect.poll(f, { timeout: 8000, interval: 30 });

describe('Claude Code', () => {
  it('that says what it does is followed, and its turn has a name for every window', async () => {
    const c = claude({ status: 'idle' });
    c.say();
    await wait(100);
    c.logs(asks);
    c.say({ status: 'busy' });
    await until(c.job).toBe('think');
    c.logs(uses('Write', { file_path: join(c.cwd, 'a.js') }));
    await until(() => c.told.pals[0].what).toBe('writes a.js');
    c.logs(gets('Write', { type: 'create', content: 'x' }), says('end_turn', 'Done.'));
    c.say({ status: 'idle' });
    await until(c.job).toBe('done');
    expect(c.added).toContainEqual({ wrote: join(c.cwd, 'a.js'), id: 't-Write' });
    expect(c.added).toContainEqual({ turns: 1, ms: expect.any(Number), id: `${ID} u0` });
  });

  for (const log of [true, false]) {
    it(`of an older version is followed by its log, ${log ? 'which is there' : 'once there is one'}`, async () => {
      const c = claude({}, { log });
      c.say();
      await wait(400);
      expect(c.told.pals).toEqual([]);
      c.logs(asks);
      await until(c.job).toBe('think');
      c.logs(uses('Bash', { command: 'npm test' }));
      await until(c.job).toBe('test');
      c.logs(gets('Bash', { stdout: 'ok', stderr: '' }), says('end_turn', 'Done.'));
      await until(c.job).toBe('done');
      // and the next turn
      c.logs(asks);
      await until(c.job).toBe('think');
      c.logs(says(null, 'Let me see.'), {
        type: 'user',
        message: { content: '[Request interrupted by user]' },
      });
      await until(c.job).toBe('rest');
    });
  }

  it('without a small file is followed by its log, until there is one', async () => {
    const c = claude();
    agents.trail(c.file);
    await wait(400);
    expect(c.told.pals).toEqual([]);
    c.logs(asks, uses('Write', { file_path: join(c.cwd, 'a.js') }));
    await until(() => c.told.pals[0]?.what).toBe('writes a.js');
    c.logs(gets('Write', { type: 'create', content: 'x' }));
    await until(() => c.added).toContainEqual({ wrote: join(c.cwd, 'a.js'), id: 't-Write' });
    c.say({ status: 'busy' });
    await until(() => c.told.pals.map((p) => p.id)).toEqual([`claude-${process.ppid}`]);
    c.logs(says('end_turn', 'Done.'));
    c.say({ status: 'idle' });
    await until(c.job).toBe('done');
    // the diary counts a call only once
    expect(new Set(c.added.filter((a) => a.wrote).map((a) => a.id)).size).toBe(1);
    agents.trail(c.file);
    await wait(200);
    expect(c.told.pals).toHaveLength(1);
  });

  it('in another project is shown with its name, and does not call', async () => {
    const c = claude({ status: 'busy' }, { ours: false });
    c.logs(asks);
    c.say();
    await until(c.job).toBe('think');
    expect(c.told.pals[0].where).toBe(`shop-${n}`);
    expect(c.told.sign).toBeUndefined();
  });

  it('that some program uses for itself elsewhere is not shown', async () => {
    const c = claude({ status: 'busy', kind: 'bg' }, { ours: false });
    c.say();
    await wait(600);
    expect(c.told.pals).toEqual([]);
  });

  it('writes files with commands where there is no git', async () => {
    const c = claude({ status: 'busy' });
    c.logs(asks);
    c.say();
    await until(c.job).toBe('think');
    c.logs(uses('Bash', { command: "cat > b.js <<'E'\n1\nE" }), gets('Bash', { stdout: '' }));
    await until(() => c.added).toContainEqual({ wrote: join(c.cwd, 'b.js'), id: 't-Bash 0' });
  });
});

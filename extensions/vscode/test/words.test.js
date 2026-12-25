// What an agent does, in words, and which of its commands count.
import { describe, expect, it } from 'vitest';
import { callOf } from '../src/calls.ts';
import { agentOf, bare, saysPassed } from '../src/ear.ts';

describe('which command starts an agent that stays', () => {
  it.each([
    ['claude', 'Claude'],
    ['claude --continue', 'Claude'],
    ['claude "fix the tests"', 'Claude'],
    ['npx @anthropic-ai/claude-code', 'Claude'],
    ['~/.local/bin/claude --resume abc', 'Claude'],
    ['claude.exe', 'Claude'],
    ['FOO=1 claude --model opus', 'Claude'],
    ['codex', 'Codex'],
    ['codex "fix it"', 'Codex'],
    ['gemini', 'Gemini'],
    ['npx gemini-cli', 'Gemini'],
    ['aider --model x', 'Aider'],
    ['opencode', 'opencode'],
    ['cursor-agent', 'Cursor'],
    ['goose session', 'Goose'],
    ['copilot', 'Copilot'],
  ])('%s is %s', (command, who) => {
    expect(agentOf(command)).toBe(who);
  });

  it.each([
    'claude -p "hi"',
    'claude --print hi',
    'claude mcp list',
    'claude update',
    'claude --version',
    'codex exec "x"',
    'claude-squad',
    'claudette',
    'cat claude',
    'node claude.js',
    'npm test',
  ])('%s is none', (command) => {
    expect(agentOf(command)).toBeUndefined();
  });
});

describe('a command without that which only shortens what it prints', () => {
  // hidden: its exit code can't be seen, because it is that of another program
  it.each([
    ['npm test', 'npm test', false],
    ['npm test 2>&1', 'npm test', false],
    ['npm test 2>&1 | tail -20', 'npm test', true],
    ['npm test |& tail -3', 'npm test', true],
    ['npm test | grep -v ok | head -5', 'npm test', true],
    ['npm test > out.txt 2>&1', 'npm test', false],
    ['npm test; echo "exit: $?"', 'npm test', true],
    ['npm test && echo done', 'npm test', false],
    ['npm test || true', 'npm test', true],
    ['set -o pipefail; npm test | tee log', 'npm test', true],
    ['timeout 60 npm test', 'npm test', false],
    ['timeout -k 5 60s npm test 2>&1 | tail -5', 'npm test', true],
    ['npm run build && npm test', 'npm run build && npm test', false],
    ['npm test -- -t "a | b"', 'npm test -- -t "a | b"', false],
    ['pytest -k "x and y" -q 2>&1 | tail -3; echo ok', 'pytest -k "x and y" -q', true],
  ])('%s', (line, command, hidden) => {
    expect(bare(line)).toEqual({ command, hidden });
  });

  it.each([
    ['two commands', 'npm test; npm run lint'],
    ['two lines', 'npm test\nnpm run lint'],
    ['nobody waits for the end', 'npm test &'],
    ['nobody waits for the end, and the output is kept', 'npm test > log 2>&1 &'],
  ])('nothing: %s', (_, line) => {
    expect(bare(line)).toBeUndefined();
  });
});

describe('what a test says at its end', () => {
  it.each([
    'Tests:       24 passed, 24 total',
    '# pass 3\n# fail 0',
    'ℹ pass 3\nℹ fail 0',
    '===== 12 passed in 0.4s =====',
    '2 passing (10ms)',
    'ok  \texample.com/x\t0.01s',
    'test result: ok. 5 passed; 0 failed',
    ' Test Files  4 passed (4)',
  ])('passed: %s', (output) => {
    expect(saysPassed(output)).toBe(true);
  });

  it.each([
    'Tests:       1 failed, 23 passed, 24 total',
    '# pass 2\n# fail 1',
    '===== 1 failed, 11 passed in 0.4s =====',
    '1 passing\n1 failing',
    '--- FAIL: TestA\nFAIL\texample.com/x',
    'test result: FAILED. 4 passed; 1 failed',
    'Found 3 errors in 2 files.',
    ' Test Files  1 failed | 3 passed (4)',
  ])('failed: %s', (output) => {
    expect(saysPassed(output)).toBe(false);
  });

  it('nobody knows', () => {
    expect(saysPassed('hello')).toBeUndefined();
    expect(saysPassed('')).toBeUndefined();
  });
});

describe('the words for what an agent does', () => {
  const shell = (command) => ['Bash', { command }];

  it.each([
    [['Read', { file_path: '/p/src/cart.js' }], 'read: reads cart.js'],
    [['Edit', { file_path: '/p/src/cart.js' }], 'write: writes cart.js'],
    [['Grep', { pattern: 'total\\(' }], 'search: looks for total\\('],
    [['Glob', { pattern: '**/*.ts' }], 'search: looks for **/*.ts'],
    [shell('npm test 2>&1 | tail -20'), 'test: runs npm test'],
    [shell('cd /p && npm test'), 'test: runs npm test'],
    [shell('NODE_ENV=test npm test'), 'test: runs npm test'],
    [shell('cat src/cart.js'), 'read: reads cart.js'],
    [shell("sed -n '1,40p' src/cart.js"), 'read: reads cart.js'],
    [shell('grep -rn "applyCoupon" src'), 'search: looks for applyCoupon'],
    [shell('rg -n total'), 'search: looks for total'],
    [shell('git status'), 'search: runs git status'],
    [shell('curl -s https://www.example.com/a?b=c'), 'web: looks at example.com'],
    [shell('node seed.js'), 'run: runs node seed.js'],
    [shell('x'.repeat(200)), `run: runs ${'x'.repeat(47)}…`],
    [['WebFetch', { url: 'https://nodejs.org/api/fs.html' }], 'web: looks at nodejs.org'],
    [['WebSearch', { query: 'fs watch' }], 'web: searches the web for fs watch'],
    [['mcp__playwright__click', {}], 'web: uses playwright'],
    [['mcp__my_db__query', {}], 'run: uses my db'],
    [['TodoWrite', {}], 'plan: makes a plan'],
    [['Something', {}], 'run: uses Something'],
    [['Bash', {}], 'run: runs '],
    [['Read', undefined], 'read: reads '],
  ])('%j', ([tool, input], want) => {
    const { job, does, what } = callOf(tool, input, '/p');
    expect(`${job}: ${does} ${what}`).toBe(want);
  });

  it.each([
    [['Edit', { file_path: '/p/README.md' }], 'may it change README.md?'],
    [shell('npm install left-pad'), 'may it run npm install left-pad?'],
    [['WebFetch', { url: 'example.com' }], 'may it look at example.com?'],
  ])('and when it asks: %j', ([tool, input], want) => {
    const { may, what } = callOf(tool, input, '/p');
    expect(`may it ${may} ${what}?`).toBe(want);
  });
});

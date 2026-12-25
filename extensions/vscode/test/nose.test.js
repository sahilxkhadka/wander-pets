// The nose against what real tools printed. printed/ holds their output, colours and all, from a project in
// /home/me/shop.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sniff } from '../src/nose.ts';

const PRINTED = join(import.meta.dirname, 'printed');
const SHOP = '/home/me/shop';

// the person's own files; everything else belongs to somebody else
const OWN = `
  src/cart.js src/lint.js syntax.js crash.js test/cart.test.js test/v.test.mjs test/v2.test.js test/v3.test.js
  cart.ts
  shop/cart.py tests/test_cart.py tests/test_unit.py bad.py main.py typed.py
  broken/main.go shop/cart.go shop/cart_test.go
  src/lib.rs src/main.rs
  shop/Cart.java shop/Bad.java
  main.c cart.rb cart_test.rb main.rb main.php
  src/Cart.cs tests/CartTests.cs Program.cs
`
  .trim()
  .split(/\s+/)
  .map((file) => join(SHOP, file));

const smell = async (text) => {
  const finds = await sniff(text, {
    cwd: SHOP,
    own: async (file) => (OWN.includes(file) ? file : undefined),
    search: async (ends) => OWN.filter((file) => ends.some((end) => file.endsWith(`/${end}`))),
  });
  return finds.map((f) => `${relative(SHOP, f.file)}:${f.line} ${f.what}`);
};

/** What it has to find first, for each tool: how the lines begin. */
const FINDS = {
  bun: ['test/v3.test.js:4 expected 6, got 2'],
  'cargo-build': ['src/main.rs:3 mismatched types'],
  'cargo-test': ['src/lib.rs:11 assertion `left == right` failed'],
  'dotnet-build': [
    "Program.cs:5 Cannot implicitly convert type 'string' to 'int'",
    "Program.cs:6 The name 'm' does not exist in the current context",
  ],
  'dotnet-run': ['Program.cs:3 System.NullReferenceException: Object reference not set'],
  'dotnet-test': [
    'tests/CartTests.cs:8 expected 6, got 2',
    'src/Cart.cs:7 System.IndexOutOfRangeException : Index was outside',
  ],
  eslint: ["src/lint.js:1 'used' is never reassigned", "src/lint.js:3 'console' is not defined"],
  gcc: ['main.c:5 ‘y’ undeclared'],
  'go-run': ['broken/main.go:4 declared and not used: x'],
  'go-test': [
    'broken/main.go:4 declared and not used: x',
    'broken/main.go:5 undefined: fmt',
    'shop/cart_test.go:7 Total() = 3, want 4',
    'shop/cart.go:11 panic: runtime error: index out of range [0] with length 0',
  ],
  'java-run': ['shop/Cart.java:5 Exception in thread "main" java.lang.ArrayIndexOutOfBounds'],
  javac: ['shop/Bad.java:3 incompatible types'],
  jest: [
    'test/cart.test.js:6 expected 6, got 2',
    "src/cart.js:7 TypeError: Cannot read properties of undefined (reading 'name')",
  ],
  make: ['main.c:5 ‘y’ undeclared'],
  minitest: ['cart_test.rb:5 expected "A", got "B"'],
  mocha: ['test/cart.test.js:7 2 !== 6', 'src/cart.js:7 TypeError: Cannot read'],
  mypy: ['typed.py:2 Incompatible return value type'],
  'node-crash': ['src/cart.js:7 TypeError: Cannot read'],
  'node-syntax': ["syntax.js:1 SyntaxError: Unexpected token ';'"],
  'node-test': ['test/v2.test.js:4 2 !== 6'],
  'npm-test': ['test/cart.test.js:6 expected 6, got 2'],
  php: ['main.php:3 '],
  'py-crash': ['shop/cart.py:6 IndexError: list index out of range'],
  'py-syntax': ['bad.py:1 SyntaxError: invalid syntax'],
  pytest: [
    'tests/test_cart.py:5 assert 2 == 6',
    'shop/cart.py:6 IndexError: list index out of range',
  ],
  'pytest-short': [
    'tests/test_cart.py:5 assert 2 == 6',
    'shop/cart.py:6 IndexError: list index out of range',
  ],
  ruby: ['cart.rb:2 '],
  ruff: ['bad.py:1 invalid-syntax: Expected a parameter'],
  'tsc-plain': ["cart.ts:2 Type 'number[]' is not assignable", "cart.ts:4 Type 'number'"],
  'tsc-pretty': ["cart.ts:2 Type 'number[]' is not assignable", "cart.ts:4 Type 'number'"],
  unittest: ['tests/test_unit.py:7 2 != 6'],
  vitest: ['test/v.test.mjs:4 expected 2 to be 6'],
};

// These recordings were made on Linux and have its paths. How the nose does on Windows is in windows.test.js.
const describeHere = describe.skipIf(process.platform === 'win32');

describeHere('the nose finds the line that broke in what is printed by', () => {
  const tools = readdirSync(PRINTED).map((file) => file.replace('.txt', ''));

  it.each(tools)('%s', async (tool) => {
    const got = await smell(readFileSync(join(PRINTED, `${tool}.txt`), 'utf8'));
    const want = FINDS[tool];
    expect(got.slice(0, want.length).map((line, i) => line.slice(0, want[i].length))).toEqual(want);
  });
});

describeHere('the nose', () => {
  it("leaves somebody else's code alone", async () => {
    expect(await smell('/usr/lib/x.js:3:1: error\nnode_modules/y/index.js:3:1: error')).toEqual([]);
  });

  it('is quiet about words without a place', async () => {
    expect(await smell('Error: it did not work\nTry again at 12:30.')).toEqual([]);
  });

  it('tells what is broken before what is only a warning', async () => {
    const text = 'src/cart.js:1:1: warning: unused\nsrc/cart.js:7:3: error: missing price';
    expect(await smell(text)).toEqual(['src/cart.js:7 missing price', 'src/cart.js:1 unused']);
  });
});

// Windows, as far as it can be tried without one: its paths, the way tools print them there, and cd.
import { win32 } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { goThere, isCheck } from '../src/ear.ts';
import { sniff } from '../src/nose.ts';

vi.hoisted(() => Object.defineProperty(process, 'platform', { value: 'win32' }));
vi.mock('path', async () => (await vi.importActual('node:path')).win32);
vi.mock('os', () => ({ homedir: () => 'C:\\Users\\me' }));

const SHOP = String.raw`c:\Users\me\my shop`;
const OWN = String.raw`
  src\cart.js test\cart.test.js src\Cart.cs tests\CartTests.cs shop\cart.py tests\test_cart.py src\cart.ts
  pkg\cart\cart_test.go src\main.rs src\main\java\shop\Cart.java main.cpp
`
  .trim()
  .split(/\s+/)
  .map((file) => win32.join(SHOP, file));

const smell = async (text) => {
  const finds = await sniff(text.replaceAll('\n', '\r\n'), {
    cwd: SHOP,
    own: async (file) =>
      OWN.find((own) => own.toLowerCase() === win32.normalize(file).toLowerCase()),
    search: async (ends) =>
      OWN.filter((own) => ends.some((end) => own.replaceAll('\\', '/').endsWith(`/${end}`))),
  });
  return finds.map((f) => `${win32.relative(SHOP, f.file)}:${f.line} ${f.what}`);
};

describe('on Windows the nose understands', () => {
  it.each([
    [
      'Jest',
      ` FAIL  test/cart.test.js
  ● adds up

    expect(received).toBe(expected) // Object.is equality

    Expected: 6
    Received: 2

      4 | test('adds up', () => {
    > 5 |   expect(total([1, 1, 4])).toBe(6);
        |                            ^

      at Object.toBe (test/cart.test.js:5:28)
`,
      [String.raw`test\cart.test.js:5 expected 6, got 2`],
    ],
    [
      'a module in Node',
      `file:///C:/Users/me/my%20shop/src/cart.js:7
  return cart.items[0].price;
                       ^

TypeError: Cannot read properties of undefined (reading 'price')
    at total (file:///C:/Users/me/my%20shop/src/cart.js:7:24)
    at file:///C:/Users/me/my%20shop/test/cart.test.js:3:1
    at ModuleJob.run (node:internal/modules/esm/module_job:234:25)
`,
      [String.raw`src\cart.js:7 TypeError: Cannot read properties of undefined (reading 'price')`],
    ],
    [
      'a script in Node',
      String.raw`C:\Users\me\my shop\src\cart.js:7
  return cart.items[0].price;

TypeError: Cannot read properties of undefined (reading 'price')
    at total (C:\Users\me\my shop\src\cart.js:7:24)
    at Object.<anonymous> (C:\Users\me\my shop\test\cart.test.js:3:1)
    at Module._compile (node:internal/modules/cjs/loader:1554:14)
`,
      [String.raw`src\cart.js:7 TypeError: Cannot read properties of undefined (reading 'price')`],
    ],
    [
      'ESLint',
      String.raw`
C:\Users\me\my shop\src\cart.js
  3:7  error  'x' is assigned a value but never used  no-unused-vars

✖ 1 problem (1 error, 0 warnings)
`,
      [String.raw`src\cart.js:3 'x' is assigned a value but never used`],
    ],
    [
      'TypeScript',
      `src/cart.ts(2,3): error TS2322: Type 'number[]' is not assignable to type 'number'.\n`,
      [String.raw`src\cart.ts:2 Type 'number[]' is not assignable to type 'number'.`],
    ],
    [
      '.NET, when it builds',
      String.raw`C:\Users\me\my shop\src\Cart.cs(5,17): error CS0029: Cannot implicitly convert type 'string' to 'int' [C:\Users\me\my shop\Shop.csproj]
`,
      [String.raw`src\Cart.cs:5 Cannot implicitly convert type 'string' to 'int'`],
    ],
    [
      '.NET, when it tests',
      String.raw`  Failed Shop.Tests.CartTests.AddsUp [7 ms]
  Error Message:
   Assert.Equal() Failure
Expected: 6
Actual:   2
  Stack Trace:
     at Shop.Tests.CartTests.AddsUp() in C:\Users\me\my shop\tests\CartTests.cs:line 8
   at System.RuntimeMethodHandle.InvokeMethod(Object target, Void** arguments, Signature sig, Boolean isConstructor)
`,
      [String.raw`tests\CartTests.cs:8 expected 6, got 2`],
    ],
    [
      'pytest',
      String.raw`________________________________ test_total _________________________________

    def test_total():
>       assert total([1, 1, 4]) == 6
E       assert 2 == 6
E        +  where 2 = total([1, 1, 4])

tests\test_cart.py:5: AssertionError
=========================== short test summary info ===========================
FAILED tests\test_cart.py::test_total - assert 2 == 6
`,
      [String.raw`tests\test_cart.py:5 assert 2 == 6`],
    ],
    [
      'Python',
      String.raw`Traceback (most recent call last):
  File "C:\Users\me\my shop\tests\test_cart.py", line 9, in <module>
    total([])
  File "C:\Users\me\my shop\shop\cart.py", line 6, in total
    return items[0]
           ~~~~~^^^
IndexError: list index out of range
`,
      [String.raw`shop\cart.py:6 IndexError: list index out of range`],
    ],
    [
      'Go',
      '--- FAIL: TestTotal (0.00s)\n    cart_test.go:7: Total() = 3, want 4\nFAIL\nFAIL\texample.com/shop/pkg/cart\t0.312s\n',
      [String.raw`pkg\cart\cart_test.go:7 Total() = 3, want 4`],
    ],
    [
      'Rust',
      String.raw`error[E0308]: mismatched types
 --> src\main.rs:3:18
  |
3 |     let n: i32 = "three";
`,
      [String.raw`src\main.rs:3 mismatched types`],
    ],
    [
      'Java',
      'Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 0 out of bounds for length 0\n\tat shop.Cart.main(Cart.java:5)\n',
      [
        String.raw`src\main\java\shop\Cart.java:5 Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 0 out of bounds for length 0`,
      ],
    ],
    [
      'Visual C++',
      String.raw`main.cpp
C:\Users\me\my shop\main.cpp(4): error C2065: 'y': undeclared identifier
`,
      [String.raw`main.cpp:4 'y': undeclared identifier`],
    ],
    ['a path of Git Bash elsewhere', 'error at\n/c/Users/me/other/x.js:3: not mine\n', []],
    [
      "somebody else's code",
      String.raw`C:\Users\me\AppData\Roaming\npm\node_modules\x\a.js:3:1: error
C:\Windows\b.js:1:1 error
`,
      [],
    ],
  ])('%s', async (_, text, want) => {
    expect(await smell(text)).toEqual(want);
  });
});

describe('on Windows', () => {
  it.each([
    [String.raw`cd packages\web && npm test`, 'npm test', String.raw`${SHOP}\packages\web`],
    ['cd "my app"; npm test', 'npm test', String.raw`${SHOP}\my app`],
    [String.raw`cd /d D:\code && npm test`, 'npm test', String.raw`D:\code`],
    [String.raw`cd ~\x; npm test`, 'npm test', String.raw`C:\Users\me\x`],
    ['npm test', 'npm test', SHOP],
    ['cd $x; npm test', 'cd $x; npm test', SHOP],
  ])('%s goes to the right folder', (line, command, cwd) => {
    expect(goThere(line, SHOP)).toMatchObject({ command, cwd });
  });

  it('the checks have their own names', () => {
    expect(['npm test', String.raw`.\gradlew.bat build`, 'dotnet test'].every(isCheck)).toBe(true);
    expect(isCheck('dir')).toBe(false);
  });
});

# @wander-pets/engine

The dogs of [Wander Pets](https://github.com/sahilxkhadka/wander-pets), without a framework. With React, [`@wander-pets/react`](https://github.com/sahilxkhadka/wander-pets/tree/main/packages/react#readme) is what you want: its readme also explains the looks, the tricks, and how the films get onto your server.

```js
import { DogStage } from '@wander-pets/engine';
import '@wander-pets/engine/style.css';

const stage = new DogStage(document.querySelector('#dog'), {
  look: 'auto',
  on: { ready: () => stage.play('wave') },
});
await stage.show('rusty');
```

The element needs a size.

| `DogStage`                            |                                                                                                                                                           |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new DogStage(element, options)`      | `look`, `quality`, `paint`, `cutout` (only the dog, without its place), and in `on` what to call: `busy`, `ready`, `trick`, `painting`, `instead`, `fail` |
| `show(dog)`                           | One of the five by its name, or a home-made dog                                                                                                           |
| `play(trick)`                         | False if it does not know this one                                                                                                                        |
| `feel(mood)`                          | `free`, `rest` or `breathe`                                                                                                                               |
| `choose(look)`, `setQuality(quality)` | Then `show()` the dog again                                                                                                                               |
| `there()`                             | Tells the dog that somebody is there: call it when the pointer moves or a key is pressed                                                                  |
| `photo()`, `portrait()`               | The picture, and the face                                                                                                                                 |
| `remove()`                            | Takes everything down                                                                                                                                     |

Other parts can be used alone:

- `@wander-pets/engine/own`: everything about home-made dogs, from what can be chosen to share codes. With types.
- `@wander-pets/engine/moves`: the skeleton and the tricks, without a picture. It needs nothing of a browser.
- `@wander-pets/engine/painter`: the painter, for browsers and Node. The commands in [`tools/paint`](https://github.com/sahilxkhadka/wander-pets/tree/main/tools/paint) show how to use it.

How it is put together: [docs/architecture.md](https://github.com/sahilxkhadka/wander-pets/blob/main/docs/architecture.md).

`src/painter/fur.c` is the part of the painter that has to be fast. After a change `npm run build:wasm` compiles it, with [Zig](https://ziglang.org) as the compiler: `pip install ziglang` is enough.

## Licence

MIT. `model/dog_skin.skn` comes from [dm_control](https://github.com/google-deepmind/dm_control), Copyright 2020 The dm_control Authors, under the Apache License 2.0: see [THIRD-PARTY.md](https://github.com/sahilxkhadka/wander-pets/blob/main/THIRD-PARTY.md).

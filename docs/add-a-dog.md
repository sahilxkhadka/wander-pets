# Add a dog

A new dog for everybody is a day of work, most of it looking. If you only want a dog for yourself, the page where dogs are made is faster, and its share code can be used like a name: `<WanderPet dog={fromCode('wanderpets1:…')} />`.

## 1. Find real ones

Look for photos of the breed from the side, from the front, sitting and lying. You need them beside your picture the whole time. Use photos that you took yourself or that are free to use, and only to look at. They do not go into the repository.

## 2. Paint it

The painted dog is what most people see. First give it a name (one word, small letters) and a place where it is at home, in [`dogs/names.js`](../packages/engine/src/dogs/names.js). Then it is one entry in `FIVE`, in [`painter/five.js`](../packages/engine/src/painter/five.js). Copy the dog that comes closest and change the copy:

- `shape`: the proportions. Every one of them is explained in `SHAPE` in [`painter/body.js`](../packages/engine/src/painter/body.js).
- `long`: how long the hair is where.
- `colour`: which colour the hair has where, with the markings.
- `hair`, `tail`, `lids`, and the colours of nose, eyes and mouth.

Then look at it, again and again:

```sh
npm run paint -- look pepper stand,sit --side 90
```

First from the side until the proportions are right, then the face from the front, then the coat. [What makes a dog look real](dogs.md#what-makes-a-dog-look-real) saves you some of our mistakes.

## 3. Shape it for Live 3D and Drawn

These two looks build the body in a simpler way. It is another entry in [`dogs/five.js`](../packages/engine/src/dogs/five.js), again best begun as a copy. `npm run dev` shows it.

## 4. Tell everybody about it

| File                                                                               | What to add                                                                  |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `packages/engine/src/dogs/own.js`                                                  | `MARKS`, `EARS_OF`, `TAIL_OF`, `MAIN`: so that people can start from it      |
| `packages/engine/src/painter/own.js`                                               | How bright its coat is and how long its hair, for dogs that are made from it |
| `packages/engine/src/looks/drawn.js`                                               | `DEEP`: how dark the edge of its coat is when it is drawn                    |
| `packages/engine/types/own.d.ts`                                                   | Its name in `DogName`                                                        |
| `packages/assets/index.js`                                                         | Its name in `DOGS`                                                           |
| `apps/web/src/components/Stage.jsx`, `Waiting.jsx`, `apps/web/src/papers.js`       | Its coat in a few words, its picture, the colour of its paper                |
| `tools/paint/group.js`, `paper.js`                                                 | Where it stands among the others                                             |
| `extensions/vscode/package.json`, `src/view.ts`, `page/pack.js`, `tools/build.mjs` | Its name, where the others are                                               |

`grep -rn toffee packages extensions apps tools --include='*.js' --include='*.ts' --include='*.mjs' --include='package.json'` finds all of them, should this list be out of date.

## 5. Have it painted

```sh
npm run paint films pepper                  # five minutes on four cores
npm run paint cutouts pepper                # seven more: the same without its place
npm run paint strips pepper,pepper-pup      # two more: VS Code, with the puppy
npm run paint faces pepper
npm run paint tricks pepper                 # the small pictures on the buttons
npm run paint group                         # all of them together, for Chrome
npm run paint page                          # the dogs that wait on the web page
```

A dog adds about 13 MB of films and 3 MB of pictures. So please paint the final version once, and not every step on the way.

## 6. Try it

`npm test` tells you what is still missing. Then look at it in the web app, in Chrome and in VS Code. In your pull request show it beside the photos you learned from, if you may show them, or link to them.

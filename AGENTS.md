# For coding agents

Wander Pets: lifelike dogs as a React package, a web app, a Chrome extension and a VS Code extension. npm workspaces, Node 22.12 or newer. [docs/architecture.md](docs/architecture.md) says where things are; read it first.

```sh
npm install
npm run dev                          # web app
npx vitest run packages/engine       # quick tests of one part; npm test runs all of them
npm run lint && npm run check        # before every commit; npm run format repairs
npm run build && npm run test:browser
npm run paint look rusty wag,sit     # look at a dog without a browser: look.png
```

- **Light comes first.** A dog that nobody looks at must not run anything. No endless CSS animations, no `setInterval`, no new dependency in what people load. See [docs/staying-light.md](docs/staying-light.md).
- **Nothing leaves the computer.** No requests, no telemetry.
- The side bar page of VS Code (`extensions/vscode/page`) has no framework on purpose. React is for the web app, the Chrome panel and the dog maker.
- `packages/assets/film`, `packages/assets/cutout`, `packages/assets/pixel` and `extensions/vscode/pictures` are made by `npm run paint`. Never edit them by hand, and paint only the clips that have changed.
- `extensions/vscode/media/album*` are the pictures of the diary. `npm run build && npm run album -w wander-pets` takes them from the page after a scene has changed.
- `packages/engine/src/painter/fur.wasm` is built from `fur.c` with `npm run build:wasm -w packages/engine`. A test compares them.
- A trick must begin and end in one of the rests with exactly the same pose. See [docs/add-a-trick.md](docs/add-a-trick.md).
- Dogs that come from outside go through `clean()` or `fromCode()`.
- Buttons, fields, type and colours come from `packages/ui`, for the web app and for the Chrome panel. Use its classes (`main`, `round`, `quiet`) and variables instead of new ones. One main button at a time. No emoji, no tilted cards, no marked words in headlines, no slogans.
- Icons and logos are made by `npm run brand` from `packages/ui/src/mark.js`. Never edit the files.
- Look at what you change. Open the page or paint the picture, by day and by night, also at 380 pixels wide and, for VS Code, 120 pixels high.
- Write comments and texts in plain, short English. A comment says why.

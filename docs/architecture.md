# How the code is put together

One repository, npm workspaces, plain JavaScript with React where there is something to click. The VS Code extension is TypeScript.

```mermaid
flowchart TD
  assets["packages/assets<br>films, pixels, places"]
  engine["packages/engine<br>the dogs, without a framework"]
  react["packages/react<br>WanderPet, DogEditor"]
  ui["packages/ui<br>buttons, type, colours"]
  web["apps/web"]
  chrome["extensions/chrome"]
  vscode["extensions/vscode"]
  paint["tools/paint"]

  engine --> react
  react --> ui
  ui --> web
  ui --> chrome
  react -->|dog maker| vscode
  engine -->|painter| vscode
  engine -->|painter| paint
  paint -->|paints| assets
  paint -->|paints| vscode
  assets -.->|files on the server| web
  assets -.-> chrome
```

## packages/engine

Everything about the dogs that has nothing to do with React.

| Folder     | What is in it                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dogs/`    | Who there is: names, tricks, places, and in `own.js` everything about home-made dogs: what can be chosen, share codes, and the check for dogs that come from others |
| `body/`    | A dog as a body: `anatomy.js` its measures, `grow.js` skin and hair, `rig.js` the skeleton                                                                          |
| `moves/`   | How it moves: `motion.js` the actor with its muscles, feet and breath, `tricks.js` a small script for every trick                                                   |
| `looks/`   | The ways to show it, one file each: `filmed.js`, `pixel.js`, `drawn.js`, `live.js`, and `still.js` for a painted picture                                            |
| `player/`  | Plays a film that one can see through: `video.js` with a `<video>`, or `canvas.js` where the browser would show it on black                                         |
| `live/`    | What only Live 3D needs: fur, places, weather, things                                                                                                               |
| `painter/` | Lays every single hair and works out its light. `fur.c` is the part that has to be fast; it is compiled to `fur.wasm`                                               |
| `studio/`  | Has a home-made dog painted in the browser and makes films of it                                                                                                    |

**`dog-stage.js`** is the way in. A `DogStage` gets an element and a dog, picks a look, loads the code of that look only, goes from one look to the next without a gap, and takes a lighter one when something does not work on this computer.

**`routine.js`** decides what a dog of clips does next, and when it holds still. The filmed dog and the pixel dog share it, and they only differ in how a clip gets onto the screen.

**`clips.js`** lists the clips. Each one begins and ends in one of four rests (stand, sit, down, sleep) with exactly the same picture, so any two of them that meet in a rest fit together.

**`scenery.js`** holds the place behind the dog and the camera. With the option `cutout` there is no place: the dog stands on the lower edge of its box, may leave it, and its shadow is see-through. **`shelf.js`** keeps what was painted of home-made dogs in IndexedDB. **`assets.js`** knows where the films are on the server.

### What happens when you write `<WanderPet dog="rusty" />`

1. The component makes a `DogStage` in its `<div>` and calls `show('rusty')`.
2. The stage asks whether the computer is weak, and how this browser can play a film with a see-through background: `playerHere()` in `films.js` tries a tiny one. That decides between `film` and `pixel`.
3. It loads `looks/filmed.js` and `film/rusty.json`, which says for every clip how long it is and where the dog is in it.
4. The place comes as one still picture. The first clip comes as a short video that lies on it. In Safari, which knows no see-through videos, it is a canvas instead: WebCodecs reads the colours and how solid each point is as two films, and WebGL puts them together. The others are fetched when the dog wants to do them.
5. The clip is over, the video holds its last picture, and nothing runs until the routine has the next wish.

### And with a home-made dog

1. Its description goes through `clean()`, which fills in what is missing and drops what does not belong there.
2. While it is painted, `looks/still.js` shows it as a picture. A worker with the painter makes that one in about a tenth of a second.
3. `studio/studio.js` starts another worker, which paints clip after clip, those first that a dog needs most, and encodes them with WebCodecs. Only one window of the browser does this at a time.
4. Every finished clip goes to the shelf, and the other windows hear of it. With the first few the dog comes alive, and with each one it learns another trick.
5. The next time the dog is there at once.

## packages/react

Three components and a hook around the engine, in five small files. `WanderPet.jsx` keeps the stage in step with the props; the dog itself never makes React render. In this repository the package is used as it is written, through the exports condition `source`. Other people get `dist/`, built by Vite, with `'use client'` on top.

## packages/ui

What the web app and the Chrome extension share, so that they look alike. It is not published.

- `ui.css` has type, colours, buttons and fields. The colours come from `places.css` of the React package, so a page takes on those of the place where the dog is, by day and by night.
- Buttons have a fine line around them and give a little when you press them. `main` is for the one button that matters most on a page, in the colour of the place (`--strong`); `round` for a button with only an icon; `quiet` for one that is no more than words.
- `DogPicker`, `LookPicker` and `TrickButton` choose with pictures of the dogs instead of words alone.
- `mark.js` has the outlines of the logo. `npm run brand` makes all icons from them, see [brand](../brand).

## packages/assets

The films, the pixel pictures and the places, 72 MB, with a plugin for Vite and a command for everybody else. A finished page needs only those files that a visitor's dog plays: a clip has 40 to 550 KB as a film, and most of them less in pixels.

## apps/web

A React page like any other: `App.jsx` holds the state, `components/` what is on the page, `hooks/` what is kept in the browser. It has no router and no state library because it does not need them. `older.js` gives browsers from before `light-dark()` the colours of the day when the page is built.

All colours are written with `light-dark()`, so `color-scheme` alone decides which ones show. `data-scheme` on the root, which the button of the page and the settings of the Chrome extension set, forces one of them; without it the system decides.

## extensions/chrome

The side panel is a React app in `src/panel/`. What has to go on while the panel is closed (timer, reminders, the number on the icon) is in `src/background.js`, without React. Both talk through `chrome.storage`. `src/rules.js` has the rules of timer, treats and days in plain functions, so they can be tested without Chrome.

## extensions/vscode

Loaded in four steps, because people already have a lot running:

1. `src/main.ts` with VS Code: 18 KB. It hears commands start and end, follows agents, and keeps the diary (`src/diary.ts`).
2. `src/work.ts` and `src/agent.ts` when a command fails or an agent begins.
3. `page/`, the dog in the side bar, when somebody opens the view. This page has no framework, because it is open the whole day beside everything else.
4. `maker/`, the page where dogs are made, when somebody asks for it. This one is React. `paint/` then paints the dog in a process of its own, at the lowest priority.

Its dogs are other pictures than those of the web page: seen from the side, walking on the spot, 24 pictures a second at most. They lie in `pictures/` as ordinary PNG files and are packed by the build.

## Tests

| Where     | What                                                                                                           |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| `*/test/` | Vitest. Rules, tricks, the painter, reading what test programs print, real git repositories, React components  |
| `e2e/`    | Playwright. The web app on computer and phone size, the Chrome extension as it is packed, the pages of VS Code |
| Not here  | A real VS Code and real coding agents: they need a screen and accounts. We try them by hand before a release   |

Tests find a stage as `document.querySelector('.wander-stage').stage` when the component gets the prop `test`.

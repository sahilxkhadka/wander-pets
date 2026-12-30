<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-night.svg">
    <img src="brand/logo.svg" alt="Wander Pets" width="380">
  </picture>
</h1>

<p align="center">
  <b>Five lifelike dogs for your React app, for Chrome and for VS Code.</b><br>
  They wag, sit, wave, spin and nap, down to single hairs, and cost a computer next to nothing.
</p>

<p align="center">
  <a href="https://pets.wanderpx.com"><b>Play with them</b></a> &nbsp;·&nbsp;
  <a href="https://pets.wanderpx.com/#chrome"><b>Add one to Chrome</b></a>
</p>

![Rusty waves in the autumn woods, Bodhi spins on a meadow, Shadow tilts its head in the snow, Toffee gives a high five on the beach, and Tiger bows in the living room](docs/images/dogs.webp)

<p align="center">
  <a href="https://github.com/sahilxkhadka/wander-pets/actions/workflows/ci.yml"><img src="https://github.com/sahilxkhadka/wander-pets/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2f6b3c" alt="MIT License"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/join_in-welcome-c4673f" alt="Join in"></a>
</p>

```jsx
import { WanderPet } from '@wander-pets/react';
import '@wander-pets/react/style.css';

<WanderPet dog="rusty" style={{ height: 320 }} />;
```

## What is in here

|                                                 |                                                                                                                                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **[React package](packages/react)**             | `<WanderPet />`, a dog as a component, and `<DogEditor />` for people who want to make their own                                                                         |
| **[Web app](apps/web)**                         | A page to play with the dogs, make one and share it by link. Built with React and the package                                                                            |
| **[Chrome extension](extensions/chrome)**       | A dog in the side panel that rests while you focus and gets you up for breaks. Timer, to-do list, reminders, guided stretches                                            |
| **[VS Code extension](extensions/vscode)**      | A pixel dog that acts out what Claude Code and other agents are doing, calls you when they need you, and finds the change that broke your tests                          |
| **[Engine](packages/engine)**                   | The dogs themselves, without a framework: bodies, tricks, four ways to show them, and the painter that lays every hair                                                   |
| **[Films and pictures](packages/assets)**       | The five dogs, painted: 145 short films with see-through backgrounds, the same in pixels, and the five places. With a plugin for Vite, and a command for everything else |
| **[Commands that paint the dogs](tools/paint)** | For everybody who wants to change a dog, teach it a trick or add a new one. They need no graphics card                                                                   |
| **[Buttons, type and colours](packages/ui)**    | What the web app and the Chrome extension share, so that they look alike                                                                                                 |
| **[Logo](brand)**                               | The dog with its nose to the wind, in every size and colour that you may need                                                                                            |

<p>
  <img src="apps/web/src/images/chrome.webp" width="49%" alt="Wander Pets in Chrome: three side panels: Rusty waves above the focus timer, Bodhi bows above a to-do list, and by night Shadow gives a high five above the photos of all dogs">
  <img src="apps/web/src/images/vscode.webp" width="49%" alt="Wander Pets in VS Code: Bodhi cooks, Shadow moonwalks, Rusty floats among planets and Toffee herds sheep">
</p>

## Four looks, one dog

| Look    |                                                                           | Costs                 |
| ------- | ------------------------------------------------------------------------- | --------------------- |
| `film`  | Up to 120,000 painted hairs, as short films over a still place            | Little                |
| `pixel` | The same dog in small pixels, with hats on holidays                       | Hardly anything       |
| `drawn` | Drawn while it moves, in an earlier style                                 | Little                |
| `live`  | Real 3D with three.js: drag to look around it                             | Wants a graphics card |
| `auto`  | `film`, or `pixel` when the computer is weak or busy. This is the default |                       |

A dog plays a short clip, and then holds still. When nobody has touched the page for a while it lies down and sleeps, and when it is scrolled out of sight it stops altogether. [How it stays light](docs/staying-light.md) has the numbers.

## Dogs that people make themselves

Size, legs, build, muzzle and fur, markings and colours, ears, tail, eyes, nose, collar: everything can be chosen. A home-made dog gets the same realistic fur as the five. The painter runs on the computer of the person who made it, in a few minutes and without a graphics card, and nothing is sent anywhere. A short code carries the dog from the web page to Chrome, to VS Code and to friends.

![A golden dog with upright ears, and beside it everything that can be chosen](extensions/vscode/images/maker.png)

## Start

You need [Node](https://nodejs.org) 22.12 or newer.

```sh
git clone https://github.com/sahilxkhadka/wander-pets.git
cd wander-pets
npm install
npm run dev        # the web app, on http://localhost:5173
```

| Command                | What it does                                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| `npm run dev`          | The web app, which follows every change of the packages, too                                              |
| `npm test`             | The quick tests, in half a minute                                                                         |
| `npm run test:browser` | The tests in a real browser. Before the first time: `npx playwright install chromium` and `npm run build` |
| `npm run lint`         | ESLint and Prettier. `npm run format` puts right what it can                                              |
| `npm run check`        | TypeScript for the VS Code extension                                                                      |
| `npm run build`        | Builds everything                                                                                         |
| `npm run package`      | Packs both extensions: a `.zip` for Chrome, a `.vsix` for VS Code                                         |
| `npm run paint`        | Paints dogs, see [tools/paint](tools/paint)                                                               |
| `npm run brand`        | Makes the logo and all icons again, see [brand](brand)                                                    |

How to try the extensions while you work on them is in the readme of each: [Chrome](extensions/chrome#try-it), [VS Code](extensions/vscode#try-it).

## Read on

- [How the dogs are made](docs/dogs.md)
- [How the code is put together](docs/architecture.md)
- [Add a trick](docs/add-a-trick.md) and [add a dog](docs/add-a-dog.md)
- [How it stays light](docs/staying-light.md)
- [How to publish it](docs/publishing.md): the web page, npm, the Chrome Web Store, the Marketplace

## Join in

Tricks, dogs, places, mistakes you have found, words that are hard to understand: everything helps. [CONTRIBUTING.md](CONTRIBUTING.md) tells how, and [ROADMAP.md](ROADMAP.md) has ideas that wait for somebody. Please be [kind](CODE_OF_CONDUCT.md).

## Licence

[MIT](LICENSE). The bodies of the dogs are based on the dog model of [dm_control](https://github.com/google-deepmind/dm_control) by DeepMind (Apache License 2.0). [THIRD-PARTY.md](THIRD-PARTY.md) lists everything that comes from others.

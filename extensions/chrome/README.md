<h1><img src="icons/48.png" alt="" width="32"> Wander Pets for Chrome</h1>

A lifelike dog in the side panel. It rests while you focus, gets you up for breaks, and does tricks when you ask.

![Three side panels: Rusty waves above the focus timer, Bodhi bows above a to-do list, and by night Shadow gives a high five above the photos of all dogs](../../apps/web/src/images/chrome.webp)

## What it does

**Focus.** Start a round, and your dog lies down beside you. When the round is over it gets up, bows and stretches, and so can you. The timer goes on when the panel is closed, and the minutes that are left stand on the icon.

**Breaks with a guide.** A stretch of one minute that the dog does with you, slow breathing, and 20 seconds of rest for your eyes.

**Reminders** to drink, to stand up and to look away. The first two wait until your break, and none of them comes while nobody is at the computer.

**A to-do list.** Finished tasks and rounds earn treats, and your dog catches them.

**Your week,** with the time you have focused and the days in a row.

**Sounds:** rain, waves, wind, a fire or a low hum, all made by the extension itself.

**Five dogs and your own.** Every dog has its place, sixteen tricks and four looks. Make your own with everything from the size to the collar. It is painted with the same realistic fur as the five, on your computer, in under four minutes. A short code takes it to a friend, to [VS Code](../vscode) or to the web page.

**Light or dark,** as your computer has it or as you choose in the settings.

Two keys, which you can change at `chrome://extensions/shortcuts`: `Alt+Shift+D` opens the panel, `Alt+Shift+F` starts and pauses the timer.

## Try it

The [web page](https://pets.wanderpx.com/#chrome) has the download and the steps. Or from a [release](https://github.com/sahilxkhadka/wander-pets/releases/latest): download `wander-pets-chrome-….zip` and unpack it into a folder that can stay where it is. Or build it yourself, in the root of the repository:

```sh
npm install
npm run build -w wander-pets-chrome    # makes extensions/chrome/dist
```

Then:

1. Open `chrome://extensions` and turn on "Developer mode" at the top right.
2. Click "Load unpacked" and choose the folder. The zip itself stays grey there: it has to be unpacked first.
3. Click the dog in the toolbar. It may hide behind the puzzle piece.

While you work on it, `npm run dev -w wander-pets-chrome` builds again after every change. Close the panel and open it again to see the difference. Only for the manifest or the background you have to press the round arrow at `chrome://extensions`.

It also works in Edge, Brave and other browsers that are made from Chromium, if they have a side panel. We have only tried it in Chromium itself.

## What it may do

| Permission      | What for                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------- |
| `sidePanel`     | The dog lives there                                                                      |
| `storage`       | Keeps your settings, your list, your week and your dogs on this computer                 |
| `alarms`        | Rings when a round or a break is over, and for reminders, also while the panel is closed |
| `notifications` | Tells you so                                                                             |
| `idle`          | Keeps quiet while nobody is at the computer                                              |

It cannot see the pages you visit. It never goes to the internet: there is no account, no advertisement, no tracking, and the browser would not let it, because its content security policy allows nothing but its own files. "Delete all my data" in the settings deletes everything, and so does removing the extension.

## How light it is

Nothing runs while the panel is closed, except timer and reminders. With the panel open, a filmed dog takes about 8 % of one processor core while you are there and 1 % while you are not, on a computer without a graphics card, and about 40 MB of memory. In pixels it is 3 %, less than 1 %, and 30 MB. [More numbers, and how to measure](../../docs/staying-light.md).

## The code

| Folder         |                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------- |
| `src/panel/`   | The side panel, a React app: `pages/`, `parts/` that they share, `hooks/`, and the store |
| `src/welcome/` | The page that opens after installing                                                     |
| `src/`         | `background.js` for what goes on while the panel is closed, and rules, words and sounds  |
| `tools/zip.js` | Packs `dist/` for the store: `npm run package -w wander-pets-chrome`                     |

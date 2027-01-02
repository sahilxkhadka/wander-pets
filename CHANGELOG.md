# Changelog

One version counts for everything in this repository. The [VS Code extension](extensions/vscode/CHANGELOG.md) also has a list of its own.

## 1.9.2

- VS Code: the dog no longer sits still beside a Claude Code that works. It goes on in a window in the back, finds sessions it did not see before, counts lines that Claude writes with commands and helpers, and says what keeps it still. See [its own list](extensions/vscode/CHANGELOG.md).

## 1.9.0

- VS Code: the dog keeps performing for as long as Claude works, also beside the panel of Claude Code, and has a life of its own in between. It keeps a diary with a streak, the lines written by hand and by Claude, badges, and bones to give it. See [its own list](extensions/vscode/CHANGELOG.md).

## 1.8.0

- A switch between light and dark, beside the links at the top of the web page and in the settings of the Chrome extension. Until you use it, both follow your system as before.
- The web page has a download of the Chrome extension, with the steps to add it.

## 1.7.0

- A new logo: a dog with its nose to the wind, its ear, hair and tongue streaming back. The web page, both extensions and all icons have it. The mark now stands beside the name instead of being its first letter.

## 1.6.1

- The run looks like that of a real dog, down to the joints:
  - The legs fold tightly when they come forward, open in front, and give under the weight before they push off. Paws tip onto their toes, and no leg gets quite straight.
  - The back bends and stretches with every leap, and the shoulder blades slide along the chest.
  - In a turn the legs swing under the body instead of out to the side.
  - The muscles of the legs swell when they work, in the films, in the pixel art and on dogs that you have made.
- Dogs that you have made learn the new run by themselves.

## 1.6.0

- The tricks look like those of a real dog, on all five dogs, on puppies and on dogs that you have made:
  - It sits down, lies down and gets up again step by step. The paws that carry it stay where they are, and the others take small steps.
  - It jumps off with its hind legs and lands on its front paws.
  - It runs in a canter now, with a back that bends and stretches. It walks in quicker, shorter steps.
  - When it rolls over, lies on its back or plays dead, its legs go loose and fall the way legs do, and nothing goes through the ground. When it plays dead, you see its belly and its face, and it breathes.
  - It shakes itself from the nose to the tail. Begging, bowing and waving are softer.
- Dogs that you have made learn all this by themselves. The buttons for the tricks have new pictures.
- The tricks on the web page are in one row that slides: under a finger, with a touchpad, by dragging it with the mouse, or with the arrows at its ends. On a phone the dog, all dogs and all tricks fit on the screen together.
- Lighter shadows on the web page: under the photo of the dog, which darkened the buttons below it on a phone, under the code and the pictures of the extensions, and under the small dogs on the buttons.
- On a phone, nothing shows behind the photo of the dog any more while one scrolls: not above it and not round its corners.
- The filmed dogs come to iPhone, iPad and Mac. Safari cannot show a video with a see-through background, so only the pixel dogs came there. Now every picture of a film is put together by the page itself, which also works in Low Power Mode. It needs Safari 16.4 or newer.
- Firefox could stop drawing the whole page after a trick. It does not any more.
- Going from one dog to the next is smooth on a weak phone: the colours of the page change at once instead of being mixed anew for every picture, and the curtain between two dogs is not painted any more.
- The first dog is there sooner, and the page answers sooner while it loads.
- The drawn dog is painted with fewer points on a computer that needs too long for it. The live dog takes its lightest form at once when it hardly moves, and if that is no help a film comes instead.
- The page has its colours again in browsers from before 2024, such as the last Chrome and the last Firefox for Windows 7 and 8, and the dogs come there too.
- A home-made dog is painted by two workers at most on a phone, so that the page stays quick meanwhile.

## 1.5.1

- A new spin, learned from real dogs. The dog walks forward on a small circle, bent like a C, with its nose in front and its hind paws under it. Its legs do not cross any more: before, they went right through each other. All looks have it, in Chrome, in VS Code and on the web page.
- Dogs that you have made learn the new spin by themselves. In VS Code their pictures are painted anew for it, once, in the background.
- The button for the trick shows the dog while it turns.

## 1.5.0

The dogs have a name of their own now, and everything has a new look.

**For everybody**

- This was "Good Dog", and it is **Wander Pets** now: the packages, both extensions, the web page and the repository. Dog codes from before can still be used.
- A new logo: a W that walks. All icons are made from it.
- The extensions are new ones to Chrome and VS Code because of the name. Remove Good Dog when you install Wander Pets, or you have two dogs. Copy the codes of your own dogs first: they do not move over by themselves.

**The web page and Chrome**

- A new look, in the colours of the place where the dog is, by day and by night.
- The dog is a large photo that moves. The other dogs are portraits beside it, and a ring goes around the one that is there.
- Every trick button shows the dog in the middle of that trick, on its own shadow.
- The panel of Chrome has a line between the dog and the page that grows while the time runs.
- Both need a browser from 2024 or newer (Chrome 123).

**React**

- New: `cutout` shows the dog alone, on whatever your page has behind it. It works with every look and with home-made dogs.
- New: `<TrickPicture />`, the dog in the middle of a trick, for buttons.
- `places.css` has colours for the night, too, and five more: `--wander-edge`, `--wander-deep`, `--wander-on-accent`, and `--wander-strong` with `--wander-on-strong` for a main button. The living room is green now instead of purple.

## 1.4.0

The first open-source version. Everything is in one repository now, written anew in React where there is something to click.

**For everybody**

- A dog that you make gets the same realistic fur as the five: in Chrome, in VS Code and on the web page. It is painted on your own computer, in under four minutes and without a graphics card. It comes alive after about fifteen seconds, and learns the rest while you watch.
- One share code for all three: a dog from Chrome can move to VS Code and to the web page.
- A new web page: five dogs in four looks, all tricks, your own dogs, and links that carry a dog to somebody else.

**React**

- New: `@wander-pets/react` with `<WanderPet />` and `<DogEditor />`, `@wander-pets/assets` with the films and pictures, `@wander-pets/engine` for pages without React.

**Chrome**

- After a jump or a run the picture could go on drifting during the next tricks. Now the camera comes back and stays.
- Reminders show the face of a dog that you made. Before, they showed a paw.

**VS Code**

- New: _Make Your Own Dog_.
- Names of agents that need you are easier to read in light themes.
- With new versions of git the dog could not remember the code of a project before its first commit. Now it can.

**For people who make dogs**

- The painter is written in JavaScript and WebAssembly now and needs nothing but Node: `npm run paint`. It is seven times faster than before.
- Bodhi is painted anew. A white line on its thigh is gone.

## Before

Good Dog for Chrome 1.0 to 1.2 and Good Dog for VS Code 1.0 to 1.3 came before this repository.

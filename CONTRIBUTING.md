# Join in

Good that you are here. This page tells how to get something into Wander Pets, from a wrong word to a new breed.

## Say what you want to do

- **You found a mistake?** [Open an issue](https://github.com/sahilxkhadka/wander-pets/issues/new/choose). A picture or a short video helps a lot, because most of this is about how something looks.
- **You have an idea?** Tell it in an issue first if it is more than a small thing. Then you do not work for nothing.
- **You want to do something but do not know what?** [ROADMAP.md](ROADMAP.md) has a list, with the easy ones on top.

## Set it up

You need [Node](https://nodejs.org) 22.12 or newer and git.

```sh
npm install
npm run dev
```

That is all for the web app and the React package. The page follows every change, in the packages too. For the extensions see "Try it" in their readmes: [Chrome](extensions/chrome#try-it), [VS Code](extensions/vscode#try-it). If you open the repository in VS Code, "Run and Debug" starts the VS Code extension for you.

Where things are: [docs/architecture.md](docs/architecture.md).

## Before you send it

```sh
npm run lint
npm run check
npm test
```

If you have changed how something looks or what happens on a click, run the browser tests as well:

```sh
npx playwright install chromium   # once
npm run build                     # they try the extensions as they are built
npm run test:browser              # all of them, about three minutes
npx playwright test --project web # only those of the web app
```

GitHub runs all of them again on your pull request. It also builds both extensions, so that anybody can try what you made: they are at the bottom of the page of the run, under "Artifacts".

## What we look at

**Does the dog look and move like a dog?** Look at photos and videos of real ones, from the same side and at the same size as your picture. [docs/dogs.md](docs/dogs.md) has what we have learned so far.

**Is it still light?** People have this open the whole day, beside their work. A dog that nobody looks at must not use the processor, and one that is looked at only while it moves. [docs/staying-light.md](docs/staying-light.md) has the rules and how to measure.

**Does everything stay on the computer?** No accounts, no tracking, no requests to anywhere. This will not change.

**Is it kind to everybody?** Everything works with the keyboard and with a screen reader, and dogs hold still for people who have asked their system for less motion.

**Can the next person read it?** The code is written in plain words. Comments say why something is as it is, not what the next line does. If you had to try three ways until one worked, write down why the other two did not.

Tests are welcome wherever something can break without anybody seeing it. A test should say what a person would notice, not how the code is built.

## Pictures and films

Films and pictures are made by `npm run paint` and are not changed by hand. When you change how a dog looks, paint only what is different, because every film stays in the history of the repository for good:

```sh
npm run paint look bodhi wag,sit                      # try it out, as often as you like
npm run paint -- films bodhi --clips wag              # then paint it
npm run paint -- strips bodhi --clips wag
```

Only add photos, sounds, letters or models if you have made them yourself, or if their licence allows everybody to use and change them, also for money. Write where they come from into [THIRD-PARTY.md](THIRD-PARTY.md). Photos that you only looked at to learn from do not belong in here.

## Licence

What you send in is under the same [MIT License](LICENSE) as everything else.

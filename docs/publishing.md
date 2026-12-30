# How to publish it

This page is for whoever looks after the repository. Everything below needs an account of yours and is only done when you do it: nothing in this repository publishes by itself, except the web page once you have turned it on.

## Before the first time

- **Is the address right?** The repository is named in the readme, the web app and the extension for VS Code. If yours is another one:

  ```sh
  git grep -l sahilxkhadka/wander-pets | xargs sed -i 's#sahilxkhadka/wander-pets#you/your-name#g'
  ```

- **Make it public**, on GitHub under Settings, General, at the bottom. Look through the issues and the history once more before: what has been public stays known.
- **Let people write in private:** Settings, Advanced Security, "Private vulnerability reporting". `SECURITY.md` and `CODE_OF_CONDUCT.md` lead there.
- **The name and the logo:** nobody has checked yet whether they are free as trademarks. Look at least into the databases of the countries where you want to use them.
- **Protect `main`** if others may push: Settings, Rules, and ask for the checks of CI.

## A new version

One version number counts for everything, because the page, the packages and both extensions are made of the same dogs.

```sh
npm run bump 1.5.0
```

Then write in `CHANGELOG.md` under `## 1.5.0` what people will notice, and what is new for VS Code also in `extensions/vscode/CHANGELOG.md`, which the Marketplace shows. Try both extensions by hand. Then:

```sh
git commit -am "Wander Pets 1.5.0"
git tag v1.5.0
git push origin main v1.5.0
```

GitHub tests it, builds both extensions, and makes a release with them and the part of the changelog. Once something is in a store or on npm, say so in `apps/web/src/links.js` under `OUT`: until then the web page tells people how to install it by hand.

## The web page

Settings, Pages, Source: "GitHub Actions". From then on every push to `main` puts the page on `https://<you>.github.io/wander-pets/`. The workflow does nothing until then.

On [Vercel](https://vercel.com/new), import the repository and press Deploy: `vercel.json` says how to build it. An address of your own goes under Settings, Domains.

Any other server works, too: `npm run build -w @wander-pets/web` makes `apps/web/dist`. If the page does not stand at the root of the server, say where: `BASE=/dogs/ npm run build -w @wander-pets/web`. The server has to answer range requests for the films, and nearly all of them do.

## npm

Three packages belong together. You need an [npm](https://www.npmjs.com) account and, for the names that begin with `@wander-pets/`, an organization called `wander-pets` there. It is free for public packages.

```sh
npm login
npm publish --access public -w packages/engine
npm publish --access public -w packages/assets
npm publish --access public -w packages/react
```

`packages/react` is built on the way. `npm publish --dry-run -w packages/react` shows before what would go up.

## Chrome Web Store

You need a [developer account](https://chrome.google.com/webstore/devconsole), which costs a small fee once.

1. `npm run package` makes `extensions/chrome/wander-pets-chrome-<version>.zip`.
2. New item, and upload it. For a new version: Package, Upload new package.
3. The answers to the questions about privacy: the extension collects nothing. What each permission is for is in [its readme](../extensions/chrome#what-it-may-do).

## Marketplace of VS Code

1. Make a publisher on [the Marketplace](https://marketplace.visualstudio.com/manage). Its ID has to be the `publisher` in `extensions/vscode/package.json`.
2. The first time, upload the `.vsix` of the release there by hand: "New extension", "Visual Studio Code".
3. Then add a policy for Trusted Publishing on the same page: the owner and the name of the repository, and `marketplace.yml` as the workflow.

From then on every release goes there by itself, without a token.

The pictures in its readme come from the repository, so they are only seen once it is public.

## Open VSX, for Cursor and others

Cursor, Windsurf, VSCodium and other editors that are made from VS Code get their extensions from [Open VSX](https://open-vsx.org). It is free.

1. Make an account at [Eclipse](https://accounts.eclipse.org/user/register), with your name on GitHub in it.
2. Log in to Open VSX with GitHub. In your profile there, log in with Eclipse and agree to the Publisher Agreement.
3. Make a token under Settings, Access Tokens. It goes into the repository under Settings, Secrets and variables, Actions, as `OVSX_TOKEN`.

From then on every release goes there by itself. For the newest one that is out already, start the workflow "Open VSX" by hand under Actions.

Zed can't take it: its extensions can't draw a view of their own.

// Plays the part of VS Code for one of the pages of the extension, which is then alone in a browser.
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

export const EXTENSION = join(import.meta.dirname, '../../extensions/vscode');
const ORIGIN = 'http://wander.pets';
const TYPES = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
};

/** What VS Code tells a page about its theme. */
const THEMES = {
  dark: {
    class: 'vscode-dark',
    'editor-background': '#1f1f1f',
    'sideBar-background': '#181818',
    foreground: '#cccccc',
    descriptionForeground: '#9d9d9d',
    focusBorder: '#0078d4',
    'button-background': '#0078d4',
    'button-foreground': '#ffffff',
    'button-hoverBackground': '#026ec1',
    'button-border': '#ffffff12',
    'button-secondaryBackground': '#313131',
    'button-secondaryForeground': '#cccccc',
    'button-secondaryHoverBackground': '#3c3c3c',
    'input-background': '#313131',
    'input-border': '#3c3c3c',
    'input-foreground': '#cccccc',
    'input-placeholderForeground': '#989898',
    'editorError-foreground': '#f14c4c',
    'charts-red': '#f14c4c',
    errorForeground: '#f85149',
    'list-errorForeground': '#f88070',
    'list-warningForeground': '#cca700',
    'progressBar-background': '#0078d4',
    'textLink-foreground': '#4daafc',
  },
  light: {
    class: 'vscode-light',
    'editor-background': '#ffffff',
    'sideBar-background': '#f8f8f8',
    foreground: '#3b3b3b',
    descriptionForeground: '#3b3b3b',
    focusBorder: '#005fb8',
    'button-background': '#005fb8',
    'button-foreground': '#ffffff',
    'button-hoverBackground': '#0258a8',
    'button-border': '#0000001a',
    'button-secondaryBackground': '#e5e5e5',
    'button-secondaryForeground': '#3b3b3b',
    'button-secondaryHoverBackground': '#cccccc',
    'input-background': '#ffffff',
    'input-border': '#cecece',
    'input-foreground': '#3b3b3b',
    'input-placeholderForeground': '#767676',
    'editorError-foreground': '#e51400',
    'charts-red': '#e51400',
    errorForeground: '#c72e0f',
    'list-errorForeground': '#b01011',
    'list-warningForeground': '#855f00',
    'progressBar-background': '#005fb8',
    'textLink-foreground': '#005fb8',
  },
  contrast: {
    class: 'vscode-high-contrast',
    'editor-background': '#000000',
    'sideBar-background': '#000000',
    foreground: '#ffffff',
    descriptionForeground: 'rgba(255, 255, 255, 0.7)',
    focusBorder: '#f38518',
    'button-background': 'transparent',
    'button-foreground': '#ffffff',
    'button-secondaryBackground': 'transparent',
    'button-secondaryForeground': '#ffffff',
    'input-background': '#000000',
    'input-border': '#6fc3df',
    'input-foreground': '#ffffff',
    'input-placeholderForeground': 'rgba(255, 255, 255, 0.7)',
    'editorError-foreground': '#f48771',
    'charts-red': '#f48771',
    'editorWarning-foreground': '#ffd370',
    errorForeground: '#f48771',
    'progressBar-background': '#6fc3df',
    'textLink-foreground': '#21a6ff',
    contrastBorder: '#6fc3df',
  },
};

/** Runs in the page before anything else. */
function pretend({ kept, random, name, style, ground }) {
  if (random !== undefined) Math.random = () => random;
  window.told = []; // what the page has told the extension
  window.kept = kept; // what the page has asked VS Code to keep
  window.acquireVsCodeApi = () => ({
    postMessage: (message) => window.told.push(message),
    getState: () => window.kept,
    setState: (state) => (window.kept = state),
  });
  new MutationObserver((_, watcher) => {
    if (!document.body) return;
    watcher.disconnect();
    document.documentElement.style.cssText = `${style}; --vscode-font-size: 13px; --vscode-font-family: sans-serif`;
    document.body.className = name;
    document.body.style.background = `var(--vscode-${ground})`;
  }).observe(document, { childList: true, subtree: true });
}

/**
 * Gets a page of the extension ready, and gives a function that opens it.
 * html: see extensions/vscode/src/page.ts; asked: hears of every file that the page loads; kept: what VS Code has kept for
 * it from the last time; random: what Math.random() gives, if it should not be chance.
 */
export async function openIn(page, html, { theme = 'dark', ground, kept = null, random, asked }) {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') {
      const body = html(ORIGIN, (...file) => `${ORIGIN}/${file.join('/')}`);
      await route.fulfill({ contentType: 'text/html', body });
      return;
    }
    asked?.(pathname);
    const body = await readFile(join(EXTENSION, pathname));
    await route.fulfill({ body, contentType: TYPES[extname(pathname)] ?? 'text/plain' });
  });
  const { class: name, ...colours } = THEMES[theme];
  const style = Object.entries(colours)
    .map(([key, value]) => `--vscode-${key}:${value}`)
    .join(';');
  await page.addInitScript(pretend, { kept, random, name, style, ground });
  return () => page.goto(`${ORIGIN}/`);
}

/** Sends a message to the page, as the extension does. */
export const tell = (page, message) =>
  page.evaluate((message) => {
    window.postMessage(message, '*');
    return new Promise((done) => {
      const after = new MessageChannel();
      after.port1.onmessage = done;
      after.port2.postMessage(0);
    });
  }, message);

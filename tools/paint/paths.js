// Where the pictures of this repository are.
import { join } from 'node:path';

export const ROOT = join(import.meta.dirname, '../..');
export const ASSETS = join(ROOT, 'packages/assets'); // film, pixel and img: for the web page, the React package and Chrome
export const WEB = join(ROOT, 'apps/web');
export const CHROME = join(ROOT, 'extensions/chrome');
export const VSCODE = join(ROOT, 'extensions/vscode');

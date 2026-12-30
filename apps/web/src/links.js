export const REPO = 'https://github.com/sahilxkhadka/wander-pets';
/** The newest one of the releases, see .github/workflows/release.yml. */
export const CHROME_ZIP = `${REPO}/releases/latest/download/wander-pets-chrome.zip`;
export const REACT_DOCS = `${REPO}/tree/main/packages/react#readme`;
export const CHROME = `${REPO}/tree/main/extensions/chrome#readme`;
export const VSCODE = `${REPO}/tree/main/extensions/vscode#readme`;
export const HOW_THEY_ARE_MADE = `${REPO}/blob/main/docs/dogs.md`;
export const CONTRIBUTING = `${REPO}/blob/main/CONTRIBUTING.md`;

/** Where people get it, as soon as it is there: the address in the store, or true for npm. Until then the page says that it
 *  is not there yet, and how to go about it. */
export const OUT = {
  npm: false,
  chrome: null,
  vscode: 'https://marketplace.visualstudio.com/items?itemName=wander-pets.wander-pets',
};

/** Where Cursor, Windsurf, VSCodium and other editors that are made from VS Code get their extensions. */
export const OPEN_VSX = 'https://open-vsx.org/extension/wander-pets/wander-pets';

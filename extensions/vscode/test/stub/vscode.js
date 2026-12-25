// Stands in for VS Code in the tests: only what the parts without a window ask for.
export const window = { state: { focused: true }, terminals: [] };
export const workspace = { getConfiguration: () => ({ get: (_, or) => or }) };
export const extensions = {};
export const commands = {};

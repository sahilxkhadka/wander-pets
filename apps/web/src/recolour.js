let timer = 0;

/**
 * Gives the page other colours by a data attribute of its root, or takes that away. They change in one go: if every button and
 * line faded into its new colour, a weak phone would paint the whole page anew for each step of that.
 */
export function recolour(name, value) {
  const { dataset } = document.documentElement;
  if (dataset[name] === (value ?? undefined)) return;
  dataset.turns = '';
  if (value) dataset[name] = value;
  else delete dataset[name];
  clearTimeout(timer);
  timer = setTimeout(() => delete dataset.turns, 100);
}

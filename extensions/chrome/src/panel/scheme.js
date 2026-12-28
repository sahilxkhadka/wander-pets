/** Light, dark, or as the system has it. packages/ui has the styles for it. */
export function showScheme(scheme) {
  const { dataset } = document.documentElement;
  if (scheme === 'system') delete dataset.scheme;
  else dataset.scheme = scheme;
}

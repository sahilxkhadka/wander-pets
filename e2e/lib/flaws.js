import { expect } from '@playwright/test';

/** Runs in the page: what is cut off, too small to hit, or too faint to read. */
function findFlaws(least) {
  const flaws = [];
  const LEFT_OUT = 'svg, .wander-stage, #scene, [aria-hidden="true"]';

  // half way from one colour to the next nothing can be read, but that is soon over
  for (const change of document.getAnimations()) {
    if (change instanceof CSSTransition) change.finish();
  }

  const isSeen = (element) => {
    const { width, height } = element.getBoundingClientRect();
    return width > 1 && height > 1 && element.checkVisibility({ visibilityProperty: true });
  };
  const nameOf = (element) =>
    `${element.tagName.toLowerCase()} "${element.textContent.trim().slice(0, 30)}"`;
  /** Its end can be reached, or an ellipsis says that there is more. */
  const mayBeLonger = (element) => {
    const { overflowX, textOverflow } = getComputedStyle(element);
    return (
      ['auto', 'scroll'].includes(overflowX) ||
      (overflowX === 'hidden' && textOverflow === 'ellipsis')
    );
  };
  const isInRow = (element) => {
    for (let e = element; e && e !== document.body; e = e.parentElement) {
      if (mayBeLonger(e) && e.scrollWidth > e.clientWidth) return true;
    }
    return false;
  };

  // A colour can be written in many ways, and a canvas knows them all.
  const dot = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const parse = (colour) => {
    dot.clearRect(0, 0, 1, 1);
    dot.fillStyle = colour;
    dot.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = dot.getImageData(0, 0, 1, 1).data;
    return { rgb: [r, g, b], a: a / 255 };
  };
  const brightness = (rgb) => {
    const [r, g, b] = rgb.map((v) =>
      v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const isOnPicture = (element) => {
    if (element.classList.contains('wander-pets')) return true;
    const image = element.parentElement?.querySelector(':scope > img');
    return !!image && [image, element].some((e) => getComputedStyle(e).position === 'absolute');
  };
  /** The plain colour behind a text, or null when that is a picture or a pattern. */
  const behind = (element) => {
    for (let e = element; e; e = e.parentElement) {
      if (isOnPicture(e)) return null;
      const { backgroundColor, backgroundImage } = getComputedStyle(e);
      const { rgb, a } = parse(backgroundColor);
      if (a > 0.95) return rgb;
      if (backgroundImage !== 'none') return null;
    }
    return [255, 255, 255];
  };
  const contrast = (one, other) => {
    const [dark, light] = [brightness(one), brightness(other)].sort((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
  };

  const hasText = (element) =>
    [...element.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  /** Is there something to read or to click that goes over the edge? A picture may run out of its frame. */
  const cutsOff = (frame) => {
    const { left, right } = frame.getBoundingClientRect();
    const isOver = (element) => {
      const box = element.getBoundingClientRect();
      return box.left < left - 1 || box.right > right + 1;
    };
    const inside = [...frame.querySelectorAll('*')].filter(
      (e) => (hasText(e) || e.matches('a, button, input, select')) && !e.closest(LEFT_OUT),
    );
    return hasText(frame) || inside.some((e) => isSeen(e) && isOver(e));
  };

  if (document.documentElement.scrollWidth > innerWidth) flaws.push('wider than the window');

  for (const element of document.querySelectorAll('body *')) {
    if (element.closest(LEFT_OUT) || !isSeen(element)) continue;
    const { left, right, width, height } = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const name = nameOf(element);

    if (!isInRow(element) && (left < -1 || right > innerWidth + 1)) flaws.push(`outside: ${name}`);

    const isControl = element.matches('button, select, input:not([type=radio], [type=checkbox])');
    if (isControl && element.type !== 'range' && Math.min(width, height) < least.target) {
      flaws.push(`only ${Math.round(width)} x ${Math.round(height)}: ${name}`);
    }

    const isCut = element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0;
    const isHidden = style.overflowX === 'hidden' && style.textOverflow !== 'ellipsis';
    if (isCut && isHidden && cutsOff(element)) flaws.push(`cut off: ${name}`);

    if (!hasText(element)) continue;
    if (parseFloat(style.fontSize) < least.text) flaws.push(`tiny: ${name}`);
    const back = behind(element);
    if (!back || element.closest(':disabled')) continue;
    const seen = contrast(parse(style.color).rgb, back);
    if (seen < least.contrast) flaws.push(`faint, ${seen.toFixed(1)}: ${name}`);
  }
  return [...new Set(flaws)];
}

const LEAST = {
  target: 34, // pixels, for what can be hit
  text: 13, // pixels
  contrast: 4.5,
};
/** Nothing on the page is cut off, too small to hit or too faint to read. */
export async function expectNoFlaws(page, what, least) {
  expect(await page.evaluate(findFlaws, { ...LEAST, ...least }), what).toEqual([]);
}

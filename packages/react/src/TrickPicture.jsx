import { TRICKS, assetUrl } from '@wander-pets/engine';
import { COAT, startFrom } from '@wander-pets/engine/own';

const ACROSS = 4; // the pictures of a dog are on one sheet, four in a row

/**
 * The dog in the middle of one of its tricks, as a small picture: for a button that asks for it. A home-made dog has no
 * pictures of its own, so it is shown as a shape in the colour of its fur.
 */
export function TrickPicture({ dog = 'shadow', trick, className = '', style, ...rest }) {
  const own = typeof dog === 'string' ? null : { ...startFrom(dog.base ?? 'shadow'), ...dog };
  const at = TRICKS.findIndex(([name]) => name === trick);
  const place = (n) => `${(n / (ACROSS - 1)) * 100}%`;
  const fur = own && COAT[own.coat]?.[1];
  return (
    <span
      aria-hidden="true"
      className={`wander-trick ${fur ? 'wander-shape' : ''} ${className}`
        .replace(/ +/g, ' ')
        .trim()}
      style={{
        '--wander-sheet': `url("${assetUrl(`img/${own?.base ?? dog}-tricks.webp`)}")`,
        '--wander-at': `${place(at % ACROSS)} ${place(Math.floor(at / ACROSS))}`,
        ...(fur && { '--wander-fur': fur }),
        ...style,
      }}
      {...rest}
    />
  );
}

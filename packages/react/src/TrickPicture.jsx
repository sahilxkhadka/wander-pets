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
  const sheet = `url("${assetUrl(`img/${own?.base ?? dog}-tricks.webp`)}")`;
  return (
    <span
      aria-hidden="true"
      className={`wander-trick ${fur ? 'wander-shape' : ''} ${className}`
        .replace(/ +/g, ' ')
        .trim()}
      style={{
        // Not as a variable for the style sheet: a relative address would then start from the folder of that sheet.
        ...(fur
          ? { WebkitMaskImage: sheet, maskImage: sheet } // Chrome had only the first one until version 120
          : { backgroundImage: sheet }),
        '--wander-at': `${place(at % ACROSS)} ${place(Math.floor(at / ACROSS))}`,
        ...(fur && { '--wander-fur': fur }),
        ...style,
      }}
      {...rest}
    />
  );
}

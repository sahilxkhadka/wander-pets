// In here there is no window and no document, as on a server that renders a page.
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { DogEditor, WanderPet, startFrom } from '../src/index.js';

it('leaves room for the dog', () => {
  const html = renderToString(
    <WanderPet dog="toffee" place="snow">
      Hello
    </WanderPet>,
  );
  expect(html).toContain('class="wander-pets"');
  expect(html).toContain('aria-label="Toffee, a dog"');
  expect(html).toContain('Hello');
});

it('shows the editor', () => {
  const html = renderToString(<DogEditor value={startFrom('shadow')} onChange={() => {}} />);
  expect(html).toContain('src="/wander-pets/img/shadow-face.webp"');
});

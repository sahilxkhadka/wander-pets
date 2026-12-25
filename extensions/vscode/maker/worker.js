// The painter behind the dog maker. A worker of a page of VS Code cannot fetch its files itself, so the page sends them.
import { serve } from '@wander-pets/engine/painter';

const files = new Promise((ok) => {
  self.addEventListener('message', ({ data }) => data.files && ok(data.files));
});
serve(() => files);

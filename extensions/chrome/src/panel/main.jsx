import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { configure } from '@wander-pets/react';
import '@wander-pets/react/style.css';
import '@wander-pets/react/places.css';
import '@wander-pets/ui/ui.css';
import './panel.css';
import { Panel } from './Panel.jsx';
import { load } from './store.js';

configure({ assets: '/' });

const root = createRoot(document.getElementById('app'));
load().then(
  () =>
    root.render(
      <StrictMode>
        <Panel />
      </StrictMode>,
    ),
  (error) => {
    console.error('Wander Pets:', error);
    root.render(<p role="alert">The panel could not start. Close it and open it again.</p>);
  },
);

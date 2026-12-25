import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { configure } from '@good-dog/react';
import '@good-dog/react/style.css';
import '@good-dog/react/places.css';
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
    console.error('Good Dog:', error);
    root.render(<p role="alert">The panel could not start. Close it and open it again.</p>);
  },
);

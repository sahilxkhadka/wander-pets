import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { configure } from '@wander-pets/react';
import '@fontsource-variable/nunito/wght.css';
import '@wander-pets/react/style.css';
import '@wander-pets/react/places.css';
import './styles.css';
import { App } from './App.jsx';

configure({ assets: `${import.meta.env.BASE_URL}wander-pets/` });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

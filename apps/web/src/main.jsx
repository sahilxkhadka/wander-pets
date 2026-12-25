import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { configure } from '@good-dog/react';
import '@fontsource-variable/nunito/wght.css';
import '@good-dog/react/style.css';
import '@good-dog/react/places.css';
import './styles.css';
import { App } from './App.jsx';

configure({ assets: `${import.meta.env.BASE_URL}good-dog/` });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

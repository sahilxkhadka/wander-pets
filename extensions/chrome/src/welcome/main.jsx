import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './welcome.css';
import { Welcome } from './Welcome.jsx';

createRoot(document.getElementById('app')).render(
  <StrictMode>
    <Welcome />
  </StrictMode>,
);

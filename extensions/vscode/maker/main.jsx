import { createRoot } from 'react-dom/client';
import { configure } from '@good-dog/react';
import { Maker } from './Maker.jsx';
import './maker.css';

configure({ assets: document.body.dataset.assets });
createRoot(document.querySelector('#maker')).render(<Maker />);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { preloadData } from './data/loaders';
import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/components/components.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
preloadData();

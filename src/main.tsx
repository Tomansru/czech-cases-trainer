import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App, preloadPage } from './app/App';
import { routeFor } from './app/routes';
import { preloadData } from './data/loaders';
import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/components/components.css';
// the reference pages are prerendered, so their styles go into the main stylesheet rather than the lazy chunk's CSS
// (which would arrive only with the chunk, after the HTML has been painted); last, as when it came with the chunk
import './ui/reference/reference.css';

const root = document.getElementById('root')!;

if (root.firstElementChild) {
  // a content page prerendered at build time (src/prerender): load its screen's chunk, then hydrate
  preloadPage(routeFor(location.pathname)?.page).then(() => {
    hydrateRoot(
      root,
      <StrictMode>
        <App prerendered />
      </StrictMode>,
    );
    preloadData();
  });
} else {
  // the empty app shell (app pages, 404.html, dev server)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  preloadData();
}

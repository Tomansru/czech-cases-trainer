/**
 * App shell (SPEC §12): header with navigation and theme toggle, bottom tab bar on phones, routes.
 * Routes come from the URL table (./routes.ts). `App` runs in the browser (BrowserRouter); the build-time
 * prerender renders `AppShell` inside a StaticRouter (src/prerender/entry-server.tsx).
 */
import { createElement, lazy, Suspense, useEffect, type ComponentType } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router';
import { AppStoreProvider, useAppStore } from './store';
import { SessionProvider } from './sessionContext';
import { ru } from '../i18n/ru';
import { Icon, LoadingState, ButtonLink, type IconName } from '../ui/components';
import HomeScreen from '../ui/screens/HomeScreen';
import StageScreen from '../ui/screens/StageScreen';
import SetupScreen from '../ui/screens/SetupScreen';
import SessionScreen from '../ui/screens/SessionScreen';
import SummaryScreen from '../ui/screens/SummaryScreen';
import { paths, routeFor, SITE_ROUTES, type Page } from './routes';
import './App.css';

/**
 * A lazily loaded screen that can also be loaded ahead of rendering: a prerendered page preloads its chunk
 * before hydration (main.tsx), so hydration never suspends on it.
 */
function lazyScreen<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  let loaded: ComponentType<P> | null = null;
  const remember = (m: { default: ComponentType<P> }) => {
    loaded = m.default;
    return m;
  };
  const Lazy = lazy(() => load().then(remember));
  const Screen = (props: P) => createElement(loaded ?? Lazy, props);
  return Object.assign(Screen, { preload: () => load().then(remember) });
}

/** Engine driver for development; `import.meta.env.DEV` is false in the production build, so the chunk is dropped. */
const DebugScreen = import.meta.env.DEV ? lazy(() => import('../ui/screens/DebugScreen')) : null;
const ReferenceScreen = lazyScreen(() => import('../ui/screens/ReferenceScreen'));
const StatsScreen = lazyScreen(() => import('../ui/screens/StatsScreen'));
const SettingsScreen = lazyScreen(() => import('../ui/screens/SettingsScreen'));

function PageView({ page }: { page: Page }) {
  switch (page.kind) {
    case 'home':
      return <HomeScreen />;
    case 'reference':
    case 'pattern':
    case 'case':
    case 'consonants':
      return <ReferenceScreen page={page} />;
    case 'stage':
      return <StageScreen stage={page.id} />;
    case 'setup':
      return <SetupScreen stage={page.id} />;
    case 'session':
      return <SessionScreen />;
    case 'summary':
      return <SummaryScreen />;
    case 'stats':
      return <StatsScreen />;
    case 'settings':
      return <SettingsScreen />;
  }
}

/** Load the code a page needs before the first render (used before hydrating a prerendered page). */
export function preloadPage(page: Page | undefined): Promise<unknown> {
  switch (page?.kind) {
    case 'reference':
    case 'pattern':
    case 'case':
    case 'consonants':
      return ReferenceScreen.preload();
    default:
      return Promise.resolve();
  }
}

const NAV: { to: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { to: paths.home, label: ru.nav.learn, icon: 'route', match: (p) => p === '/' || /^\/(stage|setup|summary)/.test(p) },
  { to: paths.reference, label: ru.nav.reference, icon: 'book', match: (p) => p.startsWith('/reference') },
  { to: paths.stats, label: ru.nav.stats, icon: 'chart', match: (p) => p.startsWith('/stats') },
  { to: paths.settings, label: ru.nav.settings, icon: 'sliders', match: (p) => p.startsWith('/settings') },
];

function NavLinks() {
  const { pathname } = useLocation();
  return (
    <>
      {NAV.map((n) => (
        <Link key={n.to} to={n.to} aria-current={n.match(pathname) ? 'page' : undefined}>
          <Icon name={n.icon} />
          <span>{n.label}</span>
        </Link>
      ))}
    </>
  );
}

const THEME_NEXT = { system: 'light', light: 'dark', dark: 'system' } as const;
const THEME_ICON: Record<'system' | 'light' | 'dark', IconName> = { system: 'auto', light: 'sun', dark: 'moon' };

function ThemeButton() {
  const { settings, setSettings } = useAppStore();
  const t = settings.theme;
  const name = ru.theme[t];
  return (
    <button
      type="button"
      className="icon-btn theme-btn"
      aria-label={ru.theme.toggle(name)}
      title={ru.theme.toggle(name)}
      onClick={() => setSettings({ ...settings, theme: THEME_NEXT[t] })}
    >
      <Icon name={THEME_ICON[t]} />
      <span>{name}</span>
    </button>
  );
}

function StorageNotice() {
  const { loadStatus, writeFailed } = useAppStore();
  const msg = writeFailed ? ru.storage.writeFailed : loadStatus === 'reset' ? ru.storage.reset : null;
  return msg ? <div className="notice" role="status">{msg}</div> : null;
}

function NotFound() {
  return (
    <main className="container">
      <h1>404</h1>
      <p className="muted">{ru.notFound}</p>
      <ButtonLink to={paths.home} variant="primary">{ru.toHome}</ButtonLink>
    </main>
  );
}

function Shell() {
  const { pathname } = useLocation();
  const inSession = pathname.startsWith('/session');
  useEffect(() => {
    document.body.classList.toggle('in-session', inSession);
  }, [inSession]);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = routeFor(pathname)?.title ?? ru.seo.notFound;
  }, [pathname]);
  return (
    <>
      {!inSession && (
        <header className="app-header">
          <div className="app-header-inner">
            <Link className="brand" to={paths.home}>
              <span className="brand-mark" aria-hidden="true">Č</span>
              <span>{ru.brand}</span>
            </Link>
            <nav className="top-nav" aria-label={ru.nav.label}>
              <NavLinks />
            </nav>
            <span className="spacer" />
            <ThemeButton />
          </div>
        </header>
      )}
      <StorageNotice />
      <Suspense fallback={<LoadingState text={ru.loading} />}>
        <Routes>
          {SITE_ROUTES.map((r) => (
            <Route key={r.path} path={r.path} element={<PageView key={r.path} page={r.page} />} />
          ))}
          {DebugScreen && <Route path={paths.debug} element={<DebugScreen />} />}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      {!inSession && (
        <nav className="bottom-nav" aria-label={ru.nav.label}>
          <NavLinks />
        </nav>
      )}
    </>
  );
}

/** Providers + shell, without the router (the browser and the prerender supply different routers). */
export function AppShell({ deferStorage = false }: { deferStorage?: boolean }) {
  return (
    <AppStoreProvider deferStorage={deferStorage}>
      <SessionProvider>
        <Shell />
      </SessionProvider>
    </AppStoreProvider>
  );
}

/** The browser app. `prerendered`: hydrating HTML rendered at build time (storage is read after mount). */
export function App({ prerendered = false }: { prerendered?: boolean }) {
  return (
    <BrowserRouter>
      <AppShell deferStorage={prerendered} />
    </BrowserRouter>
  );
}

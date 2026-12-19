/** App shell (SPEC §12): header with navigation and theme toggle, bottom tab bar on phones, hash routes. */
import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Link, Route, Routes, useLocation } from 'react-router';
import { AppStoreProvider, useAppStore } from './store';
import { SessionProvider } from './sessionContext';
import { ru } from '../i18n/ru';
import { Icon, LoadingState, ButtonLink, type IconName } from '../ui/components';
import HomeScreen from '../ui/screens/HomeScreen';
import StageScreen from '../ui/screens/StageScreen';
import SetupScreen from '../ui/screens/SetupScreen';
import SessionScreen from '../ui/screens/SessionScreen';
import SummaryScreen from '../ui/screens/SummaryScreen';
import './App.css';

/** Engine driver for development; `import.meta.env.DEV` is false in the production build, so the chunk is dropped. */
const DebugScreen = import.meta.env.DEV ? lazy(() => import('../ui/screens/DebugScreen')) : null;
const ReferenceScreen = lazy(() => import('../ui/screens/ReferenceScreen'));
const StatsScreen = lazy(() => import('../ui/screens/StatsScreen'));
const SettingsScreen = lazy(() => import('../ui/screens/SettingsScreen'));

const NAV: { to: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { to: '/', label: ru.nav.learn, icon: 'route', match: (p) => p === '/' || /^\/(stage|setup|summary)/.test(p) },
  { to: '/reference', label: ru.nav.reference, icon: 'book', match: (p) => p.startsWith('/reference') },
  { to: '/stats', label: ru.nav.stats, icon: 'chart', match: (p) => p.startsWith('/stats') },
  { to: '/settings', label: ru.nav.settings, icon: 'sliders', match: (p) => p.startsWith('/settings') },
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
      <ButtonLink to="/" variant="primary">{ru.toHome}</ButtonLink>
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
  }, [pathname]);
  return (
    <>
      {!inSession && (
        <header className="app-header">
          <div className="app-header-inner">
            <Link className="brand" to="/">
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
          <Route path="/" element={<HomeScreen />} />
          <Route path="/stage/:id" element={<StageScreen />} />
          <Route path="/setup/:id" element={<SetupScreen />} />
          <Route path="/session" element={<SessionScreen />} />
          <Route path="/summary" element={<SummaryScreen />} />
          <Route path="/reference" element={<ReferenceScreen />} />
          <Route path="/reference/:vzor" element={<ReferenceScreen />} />
          <Route path="/stats" element={<StatsScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          {DebugScreen && <Route path="/debug" element={<DebugScreen />} />}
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

export function App() {
  return (
    <AppStoreProvider>
      <SessionProvider>
        <HashRouter>
          <Shell />
        </HashRouter>
      </SessionProvider>
    </AppStoreProvider>
  );
}

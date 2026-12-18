/** Routes (hash routing, SPEC §12.1). Screens are stubs until the designer's mockups arrive; /debug drives the engine. */
import { lazy, Suspense } from 'react';
import { HashRouter, Link, NavLink, Route, Routes, useParams } from 'react-router';
import { AppStoreProvider, useAppStore } from './store';
import { ru } from '../i18n/ru';

const DebugScreen = lazy(() => import('../ui/screens/DebugScreen'));

function Stub({ title }: { title: string }) {
  const params = useParams();
  const extra = Object.entries(params)
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');
  return (
    <section className="stub">
      <h1>{title}</h1>
      {extra && <p className="muted">{extra}</p>}
      <p className="muted">{ru.stub}</p>
    </section>
  );
}

function Home() {
  return (
    <section className="stub">
      <h1>{ru.appTitle}</h1>
      <p className="muted">{ru.stub}</p>
      <ol>
        {ru.stages.map((s) => (
          <li key={s.id}>
            <Link to={`/stage/${s.id}`}>{s.title}</Link> — {s.goal}
          </li>
        ))}
      </ol>
      <p>
        <Link to="/debug">{ru.screens.debug} →</Link>
      </p>
    </section>
  );
}

function StorageNotice() {
  const { loadStatus, writeFailed } = useAppStore();
  const msg = writeFailed ? ru.storage.writeFailed : loadStatus === 'broken' ? ru.storage.broken : loadStatus === 'future' ? ru.storage.future : null;
  return msg ? <div className="notice" role="status">{msg}</div> : null;
}

function Nav() {
  return (
    <nav className="nav">
      <NavLink to="/" end>{ru.nav.learn}</NavLink>
      <NavLink to="/reference">{ru.nav.reference}</NavLink>
      <NavLink to="/stats">{ru.nav.stats}</NavLink>
      <NavLink to="/settings">{ru.nav.settings}</NavLink>
      <NavLink to="/debug">debug</NavLink>
    </nav>
  );
}

export function App() {
  return (
    <AppStoreProvider>
      <HashRouter>
        <Nav />
        <StorageNotice />
        <main className="main">
          <Suspense fallback={<p className="muted">…</p>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/stage/:id" element={<Stub title={ru.screens.stage} />} />
              <Route path="/setup/:id" element={<Stub title={ru.screens.setup} />} />
              <Route path="/session" element={<Stub title={ru.screens.session} />} />
              <Route path="/summary" element={<Stub title={ru.screens.summary} />} />
              <Route path="/reference" element={<Stub title={ru.screens.reference} />} />
              <Route path="/reference/:vzor" element={<Stub title={ru.screens.reference} />} />
              <Route path="/stats" element={<Stub title={ru.screens.stats} />} />
              <Route path="/settings" element={<Stub title={ru.screens.settings} />} />
              <Route path="/debug" element={<DebugScreen />} />
              <Route path="*" element={<Stub title="404" />} />
            </Routes>
          </Suspense>
        </main>
      </HashRouter>
    </AppStoreProvider>
  );
}

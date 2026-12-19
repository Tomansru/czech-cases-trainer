/** /settings (SPEC §12): theme, input helpers, goal, data export/import/reset, data sources. */
import { useAppStore } from '../../app/store';
import type { Settings } from '../../domain/types';
import { Field, Segmented, Switch } from '../components';
import { AboutData } from '../settings/AboutData';
import { DataSection } from '../settings/DataSection';
import { ru } from '../../i18n/ru';
import '../settings/settings.css';

const SE = ru.settings;

const GOALS = [20, 40, 60, 100];

/** i18n option tuples → Segmented options */
const opts = <T extends string | number>(list: readonly (readonly [T, string])[]) => list.map(([value, label]) => ({ value, label }));

export default function SettingsScreen() {
  const { settings, setSettings } = useAppStore();
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings({ ...settings, [k]: v });
  const goals = GOALS.includes(settings.dailyGoal) ? GOALS : [...GOALS, settings.dailyGoal].sort((a, b) => a - b);

  return (
    <main className="container" id="main">
      <div className="page-title">
        <h1>{SE.title}</h1>
      </div>
      <section className="card settings-form" aria-label={SE.title}>
        <Field label={SE.theme}>
          <Segmented label={SE.theme} value={settings.theme} options={opts(SE.themeOpts)} onChange={(v) => set('theme', v)} />
        </Field>
        <Field>
          <Switch label={SE.forgive} hint={SE.forgiveHint} checked={settings.forgiveDiacritics} onChange={(v) => set('forgiveDiacritics', v)} />
        </Field>
        <Field label={SE.keys} hint={SE.keysHint}>
          <Segmented label={SE.keys} value={settings.showKeyboard} options={opts(SE.keysOpts)} onChange={(v) => set('showKeyboard', v)} />
        </Field>
        <Field label={SE.goal} hint={SE.goalHint}>
          <Segmented label={SE.goal} value={settings.dailyGoal} options={goals.map((g) => ({ value: g, label: String(g) }))} onChange={(v) => set('dailyGoal', v)} />
        </Field>
      </section>
      <DataSection />
      <AboutData />
    </main>
  );
}

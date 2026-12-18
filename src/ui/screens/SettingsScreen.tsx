/** /settings (SPEC §12): theme, input helpers, goal, data export/import/reset, data sources. */
import { useAppStore } from '../../app/store';
import type { Settings } from '../../domain/types';
import c from './common.module.css';
import { cx } from './common';
import { AboutData } from '../settings/AboutData';
import { Field, Seg, Switch } from '../settings/Controls';
import { DataSection } from '../settings/DataSection';
import { SE } from '../settings/texts';
import s from '../settings/settings.module.css';

const GOALS = [20, 40, 60, 100];

export default function SettingsScreen() {
  const { settings, setSettings } = useAppStore();
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings({ ...settings, [k]: v });
  const goals = GOALS.includes(settings.dailyGoal) ? GOALS : [...GOALS, settings.dailyGoal].sort((a, b) => a - b);

  return (
    <main className={c.container} id="main">
      <div className={c.pageTitle}><h1>{SE.title}</h1></div>
      <section className={cx(c.card, s.card0)}>
        <Field id="f-theme" label={SE.theme}>
          <Seg value={settings.theme} options={SE.themeOpts} onChange={(v) => set('theme', v)} />
        </Field>
        <Switch label={SE.forgive} hint={SE.forgiveHint} checked={settings.forgiveDiacritics} onChange={(v) => set('forgiveDiacritics', v)} />
        <Field id="f-keys" label={SE.keys} hint={SE.keysHint}>
          <Seg value={settings.showKeyboard} options={SE.keysOpts} onChange={(v) => set('showKeyboard', v)} />
        </Field>
        <Field id="f-goal" label={SE.goal} hint={SE.goalHint}>
          <Seg value={settings.dailyGoal} options={goals.map((g) => [g, String(g)] as const)} onChange={(v) => set('dailyGoal', v)} />
        </Field>
        <Switch label={SE.sound} checked={settings.sound} onChange={(v) => set('sound', v)} />
      </section>
      <DataSection />
      <AboutData />
    </main>
  );
}

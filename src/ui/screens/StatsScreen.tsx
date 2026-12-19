/** /stats (SPEC §13): heat map, recognition, vzor choice, hard words, activity. */
import { Link } from 'react-router';
import { isProgressEmpty } from '../../domain/screenModels';
import { useAppStore } from '../../app/store';
import c from './common.module.css';
import { cx } from './common';
import { Heatmap } from '../stats/Heatmap';
import { ActivitySection, HardWordsSection, PickSection, RecogSection, StageSection } from '../stats/Sections';
import { ru } from '../../i18n/ru';

const ST = ru.stats;

export default function StatsScreen() {
  const { progress, today } = useAppStore();
  const empty = isProgressEmpty(progress);
  return (
    <main className={c.container} id="main">
      <div className={c.pageTitle}><h1>{ST.title}</h1></div>
      {empty && (
        <section className={cx(c.card, c.stackSm)} role="status">
          <p>{ST.empty}</p>
          <Link className={cx(c.btn, c.btnPrimary)} to="/">{ST.emptyCta}</Link>
        </section>
      )}
      <StageSection progress={progress} />
      <Heatmap progress={progress} today={today} />
      <RecogSection progress={progress} />
      <PickSection progress={progress} />
      <HardWordsSection progress={progress} />
      <ActivitySection progress={progress} today={today} />
    </main>
  );
}

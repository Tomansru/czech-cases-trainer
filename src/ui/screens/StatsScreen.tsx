/** /stats (SPEC §13): heat map, recognition, vzor choice, hard words, activity. */
import { isProgressEmpty } from '../../domain/screenModels';
import { useAppStore } from '../../app/store';
import { Heatmap } from '../stats/Heatmap';
import { ActivitySection, HardWordsSection, PickSection, RecogSection, StageSection } from '../stats/Sections';
import { ButtonLink } from '../components';
import { ru } from '../../i18n/ru';
import '../stats/stats.css';
import { paths } from '../../app/routes';

const ST = ru.stats;

export default function StatsScreen() {
  const { progress, today } = useAppStore();
  const empty = isProgressEmpty(progress);
  return (
    <main className="container" id="main">
      <div className="page-title">
        <h1>{ST.title}</h1>
      </div>
      {empty && (
        <section className="card stack-sm" role="status">
          <p>{ST.empty}</p>
          <ButtonLink variant="primary" to={paths.home}>
            {ST.emptyCta}
          </ButtonLink>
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

import type { CaseNo, NumberKey, Vzor } from '../../domain/types';
import { splitEnding } from '../../domain/endings';
import s from './reference.module.css';

/** A Czech form with the ending highlighted (stem in normal colour). */
export function FormText({ form, vzor, lemma, c, n }: { form: string; vzor: Vzor; lemma: string; c: CaseNo; n: NumberKey }) {
  const sp = splitEnding(form, { vzor, lemma }, c, n);
  if (!sp.ending) return <span className={s.stem}>{form}</span>;
  return (
    <>
      <span className={s.stem}>{sp.stem}</span>
      <span className={s.end}>{sp.ending}</span>
    </>
  );
}

/** All accepted variants of a cell separated by " / ". */
export function CellForms({ variants, vzor, lemma, c, n }: { variants: string[]; vzor: Vzor; lemma: string; c: CaseNo; n: NumberKey }) {
  if (!variants.length) return <span className={s.none} aria-label="нет формы">—</span>;
  return (
    <>
      {variants.map((v, i) => (
        <span key={v + i}>
          {i > 0 && <span className={s.sep}> / </span>}
          <FormText form={v} vzor={vzor} lemma={lemma} c={c} n={n} />
        </span>
      ))}
    </>
  );
}

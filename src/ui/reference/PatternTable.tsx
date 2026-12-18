import { useState } from 'react';
import type { CaseNo, Forms, NumberKey, Vzor } from '../../domain/types';
import { CASES, CASE_INFO } from '../../domain/cases';
import { coincidenceTags } from '../../domain/screenModels';
import { CellForms } from './FormText';
import s from './reference.module.css';

interface Props {
  forms: Forms;
  vzor: Vzor;
  lemma: string;
  /** hide forms until the user clicks a cell (self-check) */
  hide?: boolean;
  /** letters on cells with coinciding forms */
  groups?: boolean;
  compact?: boolean;
  caption?: string;
}

const NUM_LABEL: Record<NumberKey, string> = { sg: 'ед. ч.', pl: 'мн. ч.' };

/** 7×2 table of a pattern or a dictionary word. Remount (key) to reset revealed cells. */
export function PatternTable({ forms, vzor, lemma, hide = false, groups = false, compact = false, caption }: Props) {
  const [peeked, setPeeked] = useState<Set<string>>(() => new Set());
  const tags = groups && !hide ? coincidenceTags(forms) : null;

  const cell = (c: CaseNo, n: NumberKey) => {
    const variants = forms[n][c - 1] ?? [];
    const id = `${n}${c}`;
    const tag = tags?.[n][c - 1];
    if (hide && variants.length && !peeked.has(id)) {
      return (
        <td key={n}>
          <button
            type="button"
            className={s.peek}
            aria-label={`Показать форму: ${c}. pád, ${NUM_LABEL[n]}`}
            onClick={() => setPeeked((p) => new Set(p).add(id))}
          >
            •••
          </button>
        </td>
      );
    }
    return (
      <td key={n} lang="cs">
        <CellForms variants={variants} vzor={vzor} lemma={lemma} c={c} n={n} />
        {tag && (
          <span className={s.grp} title="Совпадающие формы" aria-label={`совпадает с другой клеткой, метка ${tag}`}>
            {tag}
          </span>
        )}
      </td>
    );
  };

  return (
    <div className={s.tableWrap}>
      <table className={`${s.ptable} ${compact ? s.compact : ''}`}>
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr>
            <th scope="col"><span className={s.srOnly}>Падеж</span></th>
            <th scope="col">ед. ч.</th>
            <th scope="col">мн. ч.</th>
          </tr>
        </thead>
        <tbody>
          {CASES.map((c) => (
            <tr key={c}>
              <th scope="row" style={{ ['--cc' as string]: `var(--case-${c})` }}>
                {c}.<span className={s.ruCase}> {CASE_INFO[c].ruShort}</span>
              </th>
              {cell(c, 'sg')}
              {cell(c, 'pl')}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

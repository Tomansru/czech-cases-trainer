/**
 * Pattern table 7×2 (design `.ptable`): stems + highlighted endings, optional highlighted cell (O1),
 * «Скрыть формы» self-check mode (click a cell to reveal it) and letter marks for coinciding forms.
 * Shows the pattern word by default, or any noun via `noun`.
 */
import { useState, type ReactNode } from 'react';
import type { CaseNo, Forms, NumberKey, Vzor } from '../../domain/types';
import { CASES, CASE_INFO } from '../../domain/cases';
import { PATTERNS } from '../../domain/vzory';
import { WordForm } from './WordForm';
import { caseColor } from './Badge';
import { ru } from '../../i18n/ru';

export interface VzorTableProps {
  vzor: Vzor;
  /** show this noun's forms (its own paradigm) instead of the pattern word */
  noun?: { lemma: string; vzor: Vzor; forms: Forms };
  /** O1: highlighted cell */
  highlight?: { case: CaseNo; number: NumberKey } | null;
  /** self-check: forms hidden behind «•••» buttons, a click reveals one cell */
  hideForms?: boolean;
  /** letter marks (a, b, …) on cells whose forms coincide */
  groups?: boolean;
  compact?: boolean;
  /** true = «vzor · Ma», a node = custom caption, false/undefined = none */
  caption?: ReactNode | boolean;
  /** number columns to show (default both) */
  numbers?: NumberKey[];
  className?: string;
}

const NUM_ORDER: NumberKey[] = ['sg', 'pl'];

export function VzorTable({ vzor, noun, highlight, hideForms, groups, compact, caption, numbers = NUM_ORDER, className }: VzorTableProps) {
  const p = PATTERNS[vzor];
  const word = noun ?? { lemma: p.forms.sg[0][0], vzor, forms: p.forms };
  const tableKey = `${word.lemma}|${hideForms ? 1 : 0}`;
  const [peek, setPeek] = useState<{ key: string; cells: Set<string> }>({ key: tableKey, cells: new Set() });
  const peeked = peek.key === tableKey ? peek.cells : new Set<string>();

  // coinciding forms → letters
  const tags = new Map<string, string>();
  if (groups) {
    const cnt = new Map<string, number>();
    for (const n of numbers) for (const c of CASES) {
      const f = word.forms[n][c - 1].join('/');
      if (f) cnt.set(f, (cnt.get(f) ?? 0) + 1);
    }
    let letter = 0;
    for (const n of numbers) for (const c of CASES) {
      const f = word.forms[n][c - 1].join('/');
      if (f && (cnt.get(f) ?? 0) > 1 && !tags.has(f)) tags.set(f, 'abcdefghijklmn'[letter++]);
    }
  }

  const cap =
    caption === true ? (
      <caption>
        <span lang="cs">{noun ? noun.lemma : vzor}</span> <span className="muted small">· {ru.gender[p.gender].code}</span>
      </caption>
    ) : caption ? (
      <caption>{caption}</caption>
    ) : null;

  return (
    <table className={['ptable', compact ? 'ptable-compact' : '', className ?? ''].filter(Boolean).join(' ')}>
      {cap}
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">{ru.table.caseCol}</span>
          </th>
          {numbers.map((n) => (
            <th scope="col" key={n}>
              {ru.numberCol[n]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {CASES.map((c) => (
          <tr key={c}>
            <th scope="row" style={caseColor(c)}>
              {c}.<span className="ru"> {CASE_INFO[c].ruShort}</span>
            </th>
            {numbers.map((n) => {
              const forms = word.forms[n][c - 1];
              const id = `${c}|${n}`;
              const hl = !!highlight && highlight.case === c && highlight.number === n;
              const tag = tags.get(forms.join('/'));
              let content: ReactNode;
              if (forms.length === 0) content = <span className="empty">—</span>;
              else if (hideForms && !peeked.has(id))
                content = (
                  <button
                    type="button"
                    className="peek"
                    aria-label={ru.table.peek(c, n)}
                    onClick={() => setPeek({ key: tableKey, cells: new Set([...peeked, id]) })}
                  >
                    •••
                  </button>
                );
              else content = <WordForm form={forms} lexeme={word} c={c} n={n} zero={false} />;
              return (
                <td key={n} className={hl ? 'hl' : undefined} lang="cs" aria-current={hl ? 'true' : undefined}>
                  {content}
                  {tag && !hideForms && (
                    <span className="grp" title={ru.table.sameForms}>
                      {tag}
                    </span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

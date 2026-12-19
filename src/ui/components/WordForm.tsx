/** Czech forms with the ending highlighted (design `fm()`): stem in normal color, ending purple & bold. */
import { Fragment } from 'react';
import type { CaseNo, NumberKey, Vzor } from '../../domain/types';
import { splitEnding } from '../../domain/endings';
import { ru } from '../../i18n/ru';

export interface FormTextProps {
  stem: string;
  ending: string;
  /** show «∅» for a zero ending (feedback); tables hide it */
  zero?: boolean;
}

export function FormText({ stem, ending, zero = true }: FormTextProps) {
  return (
    <>
      <span className="stem">{stem}</span>
      {ending ? (
        <span className="end">{ending}</span>
      ) : zero ? (
        <span className="end-zero" title={ru.table.zeroEnding}>
          ∅
        </span>
      ) : null}
    </>
  );
}

export interface WordFormProps {
  /** one form or several variants (joined with « / », first = main) */
  form: string | string[];
  /** the word the form belongs to (its pattern decides where the ending starts) */
  lexeme: { vzor: Vzor; lemma: string };
  c: CaseNo;
  n: NumberKey;
  zero?: boolean;
}

/** A form (or variants) of a word in a cell, split into stem + ending by the pattern table. */
export function WordForm({ form, lexeme, c, n, zero = true }: WordFormProps) {
  const forms = Array.isArray(form) ? form : [form];
  return (
    <span lang="cs">
      {forms.map((f, i) => {
        const s = splitEnding(f, lexeme, c, n);
        return (
          <Fragment key={i}>
            {i > 0 && <span className="alt"> / </span>}
            {s.reliable ? <FormText stem={s.stem} ending={s.ending} zero={zero} /> : <span className="stem">{f}</span>}
          </Fragment>
        );
      })}
    </span>
  );
}

/** Typed answer: text field with diacritic keys, «Проверить» row, hint button, key hint. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Supports } from '../../domain/types';
import { revealNext } from '../../domain/hints';
import { ru } from '../../i18n/ru';
import { Button, DiacriticKeys, Kbd } from '../components';

/** Keep the focused field visible above the on-screen keyboard (visualViewport). */
function useKeepVisible(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      const el = ref.current;
      if (el && document.activeElement === el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, [ref]);
}

export function AnswerField({
  value,
  onChange,
  onSubmit,
  status,
  readOnly,
  showKeys,
  autoFocus = true,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  status: '' | 'ok' | 'warn' | 'err';
  readOnly: boolean;
  showKeys: boolean;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useKeepVisible(ref);
  useEffect(() => {
    if (autoFocus && !readOnly) ref.current?.focus({ preventScroll: false });
  }, [autoFocus, readOnly]);
  return (
    <div>
      <label className="input-label" htmlFor="answer">
        {ru.session.answerLabel}
      </label>
      <input
        ref={ref}
        id="answer"
        className={`tinput ${status}`.trim()}
        lang="cs"
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        value={value}
        readOnly={readOnly}
        aria-invalid={status === 'err' ? true : undefined}
        placeholder={ru.session.placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => {
          const el = e.currentTarget;
          // on phones the keyboard opens after focus: re-center once it is up
          window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.stopPropagation();
            if (!readOnly) onSubmit();
          }
        }}
      />
      {showKeys && !readOnly && <DiacriticKeys target={ref} />}
    </div>
  );
}

export function HintButton({ supports, level, onHint }: { supports: Supports; level: number; onHint: () => void }) {
  const r = revealNext(supports);
  if (r.gaveUp && level <= 1) return null;
  const label = r.gaveUp ? ru.giveUp : ru.session.hint;
  const what = r.gaveUp ? ru.session.giveUpWhat : r.revealed.map((k) => ru.session.supports[k]).join(` ${ru.session.and} `);
  return (
    <Button className="hint-btn" icon="bulb" onClick={onHint} title={`${label}: ${what} (H)`}>
      <span>{label}</span>
      <span className="small muted hint-what">{what}</span>
      <Kbd>H</Kbd>
    </Button>
  );
}

export function CheckRow({ disabled, onCheck, hint, label }: { disabled?: boolean; onCheck: () => void; hint?: ReactNode; label?: string }) {
  return (
    <div className="actions">
      {hint}
      <Button variant="primary" size="lg" onClick={onCheck} disabled={disabled}>
        {label ?? ru.session.check} <Kbd>Enter</Kbd>
      </Button>
    </div>
  );
}

export function KeysNote({ from, to }: { from: number; to: number }) {
  return (
    <p className="dia-note keys-note">
      {ru.session.keysPrefix} <Kbd>{from}</Kbd>–<Kbd>{to}</Kbd>
    </p>
  );
}

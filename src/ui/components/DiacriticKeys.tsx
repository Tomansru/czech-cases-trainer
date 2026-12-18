/**
 * On-screen keys á č ď é ě í ň ó ř š ť ú ů ý ž (SPEC §12.5). A key inserts its letter at the caret of the
 * active field and keeps the focus there (handler on pointerdown with preventDefault). Without `target`
 * the last focused text field of the page is used (e.g. the cells of a table task).
 */
import type { PointerEvent, RefObject } from 'react';
import { ru } from '../../i18n/ru';

export const DIACRITIC_LETTERS = ['á', 'č', 'ď', 'é', 'ě', 'í', 'ň', 'ó', 'ř', 'š', 'ť', 'ú', 'ů', 'ý', 'ž'] as const;

type TextField = HTMLInputElement | HTMLTextAreaElement;

let lastFocused: TextField | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && (t.type === 'text' || t.type === 'search'))) lastFocused = t;
  });
}

/** Insert text at the caret of a (React-controlled) field and notify React via a native input event. */
export function insertAtCaret(el: TextField, text: string): void {
  if (el.readOnly || el.disabled) return;
  const a = el.selectionStart ?? el.value.length;
  const b = el.selectionEnd ?? el.value.length;
  const value = el.value.slice(0, a) + text + el.value.slice(b);
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  const pos = a + text.length;
  el.setSelectionRange(pos, pos);
  el.focus({ preventScroll: true });
}

export interface DiacriticKeysProps {
  /** field to insert into; default — the last focused text field */
  target?: RefObject<TextField | null>;
  className?: string;
}

export function DiacriticKeys({ target, className }: DiacriticKeysProps) {
  const field = (): TextField | null => {
    const t = target?.current ?? lastFocused;
    return t && t.isConnected ? t : null;
  };
  const insert = (ch: string) => {
    const el = field();
    if (el) insertAtCaret(el, ch);
  };
  return (
    <div className={['dia', className ?? ''].join(' ').trim()} role="group" aria-label={ru.dia.group}>
      {DIACRITIC_LETTERS.map((ch) => (
        <button
          key={ch}
          type="button"
          lang="cs"
          tabIndex={-1}
          aria-label={ru.dia.insert(ch)}
          onPointerDown={(e: PointerEvent) => {
            e.preventDefault();
            insert(ch);
          }}
          onClick={(e) => {
            // keyboard / assistive activation (no pointer)
            if (e.detail === 0) insert(ch);
          }}
        >
          {ch}
        </button>
      ))}
    </div>
  );
}

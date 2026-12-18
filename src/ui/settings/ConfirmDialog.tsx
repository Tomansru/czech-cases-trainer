import { useEffect, useId, useRef, type ReactNode } from 'react';
import c from '../screens/common.module.css';
import { cx } from '../screens/common';
import s from './settings.module.css';

interface Props {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Modal confirmation on a native <dialog> (focus trap, Esc, inert background). Mount it only while open. */
export function ConfirmDialog({ title, children, confirmLabel, cancelLabel, danger, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) d.showModal();
    return () => {
      if (d.open) d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={s.dialog}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
    >
      <div className={s.modal}>
        <h2 id={id}>{title}</h2>
        <div className={c.stackSm}>{children}</div>
        <div className={s.modalActions}>
          <button type="button" className={c.btn} autoFocus onClick={onCancel}>{cancelLabel}</button>
          <button type="button" className={cx(c.btn, danger ? c.btnDanger : c.btnPrimary)} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </dialog>
  );
}

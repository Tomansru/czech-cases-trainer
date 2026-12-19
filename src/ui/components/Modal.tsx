/** Modal dialog and bottom sheet / side panel, both on native <dialog> (Esc and backdrop click close). */
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { IconButton } from './Button';
import { ru } from '../../i18n/ru';

function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
      // React's autoFocus runs before the dialog opens: focus the marked control now
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [open]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    d.addEventListener('cancel', onCancel);
    return () => d.removeEventListener('cancel', onCancel);
  }, [onClose]);
  const onBackdrop = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === ref.current) onClose();
  };
  return { ref, onBackdrop };
}

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  /** buttons row (right-aligned) */
  actions?: ReactNode;
}

/** Centered confirmation dialog (exit session, reset progress). */
export function Modal({ open, onClose, title, children, actions }: ModalProps) {
  const { ref, onBackdrop } = useDialog(open, onClose);
  const titleId = useId();
  return (
    <dialog ref={ref} className="dlg" onClick={onBackdrop} aria-labelledby={titleId}>
      {open && (
        <div className="modal">
          <h2 id={titleId}>{title}</h2>
          {children}
          {actions && <div className="modal-actions">{actions}</div>}
        </div>
      )}
    </dialog>
  );
}

/** Bottom sheet on phones, right side panel from 960px (reference from a task). */
export function Sheet({ open, onClose, title, children }: Omit<ModalProps, 'actions'>) {
  const { ref, onBackdrop } = useDialog(open, onClose);
  const titleId = useId();
  return (
    <dialog ref={ref} className="dlg" onClick={onBackdrop} aria-labelledby={titleId}>
      {open && (
        <div className="sheet">
          <div className="grab" aria-hidden="true" />
          <div className="row">
            <h2 id={titleId}>{title}</h2>
            <span className="spacer" />
            <IconButton icon="close" label={ru.closeEsc} onClick={onClose} />
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

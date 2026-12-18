import { useRef, useState, type ChangeEvent } from 'react';
import type { Progress, Settings } from '../../domain/types';
import { emptyProgress, resetStage, totalAnswers } from '../../domain/progress';
import { buildExport, exportFileName, IMPORT_ERRORS, parseImport, type ImportResult } from '../../storage/exportImport';
import { useAppStore } from '../../app/store';
import { ru } from '../../i18n/ru';
import c from '../screens/common.module.css';
import { cx } from '../screens/common';
import { ConfirmDialog } from './ConfirmDialog';
import { SE } from './texts';
import s from './settings.module.css';

type Pending =
  | { kind: 'import'; result: Extract<ImportResult, { ok: true }>; fileName: string }
  | { kind: 'all' }
  | { kind: 'stage'; stage: number }
  | null;

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataSection() {
  const { progress, setProgress, settings, setSettings, today } = useAppStore();
  const [pending, setPending] = useState<Pending>(null);
  const [applySettings, setApplySettings] = useState(true);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const answers = totalAnswers(progress);

  const onExport = () => {
    download(buildExport(progress, settings, new Date().toISOString()), exportFileName(today));
    setMsg({ kind: 'ok', text: SE.exported });
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setMsg(null);
    let text: string;
    try {
      text = await f.text();
    } catch {
      setMsg({ kind: 'err', text: 'Не удалось прочитать файл.' });
      return;
    }
    const r = parseImport(text, new Date().toISOString());
    if (!r.ok) {
      setMsg({ kind: 'err', text: IMPORT_ERRORS[r.error] });
      return;
    }
    setApplySettings(true);
    setPending({ kind: 'import', result: r, fileName: f.name });
  };

  const done = (text: string) => {
    setPending(null);
    setMsg({ kind: 'ok', text });
  };

  const confirm = () => {
    if (!pending) return;
    const now = new Date().toISOString();
    if (pending.kind === 'import') {
      setProgress(pending.result.progress);
      if (applySettings && pending.result.settings) setSettings(pending.result.settings as Settings);
      done('Прогресс загружен из файла.');
    } else if (pending.kind === 'all') {
      setProgress(emptyProgress(now));
      done('Прогресс сброшен.');
    } else {
      const next: Progress = { ...resetStage(progress, pending.stage), updatedAt: now };
      setProgress(next);
      done(`Этап ${pending.stage} сброшен.`);
    }
  };

  return (
    <>
      <h2 className={c.sectionTitle}>{SE.data}</h2>
      <section className={cx(c.card, c.stack)} aria-label={SE.data}>
        <p className={cx(c.small, c.muted)}>{SE.dataNote}</p>
        <p className={c.small}>Сейчас сохранено ответов: <b>{answers}</b>.</p>
        <div className={c.row}>
          <button type="button" className={c.btn} onClick={onExport}>{SE.export}</button>
          <button type="button" className={c.btn} onClick={() => fileRef.current?.click()}>{SE.import}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className={s.hiddenFile} tabIndex={-1} aria-hidden="true" onChange={onFile} />
        </div>
        <div role="status" aria-live="polite">
          {msg && <p className={cx(c.small, msg.kind === 'ok' ? s.ok : s.err)}>{msg.text}</p>}
        </div>

        <div className={s.resetBlock}>
          <h3 className={c.h3}>{SE.resetByStage}</h3>
          <p className={cx(c.small, c.muted)}>{SE.resetStageHint}</p>
          <div className={s.stageBtns}>
            {ru.stages.map((st) => (
              <button key={st.id} type="button" className={c.btn} onClick={() => setPending({ kind: 'stage', stage: st.id })} title={st.title}>
                {st.id}. {st.title}
              </button>
            ))}
          </div>
        </div>
        <div className={c.row}>
          <span className={c.spacer} />
          <button type="button" className={cx(c.btn, c.btnDanger)} onClick={() => setPending({ kind: 'all' })}>{SE.reset}</button>
        </div>
      </section>

      {pending?.kind === 'import' && (
        <ConfirmDialog title={SE.importTitle} confirmLabel={SE.importConfirm} cancelLabel={SE.cancel} danger onConfirm={confirm} onCancel={() => setPending(null)}>
          <p className={c.small}>Файл: <b>{pending.fileName}</b>. В нём ответов: <b>{pending.result.answersInFile}</b>; сейчас в браузере: <b>{answers}</b>.</p>
          <p className={c.small}>Текущий прогресс будет заменён прогрессом из файла. Это нельзя отменить.</p>
          {pending.result.settings && (
            <label className={s.check}>
              <input type="checkbox" checked={applySettings} onChange={(e) => setApplySettings(e.target.checked)} />
              <span className={c.small}>{SE.importApplySettings}</span>
            </label>
          )}
        </ConfirmDialog>
      )}
      {pending?.kind === 'all' && (
        <ConfirmDialog title={SE.resetAllTitle} confirmLabel={SE.resetAllConfirm} cancelLabel={SE.cancel} danger onConfirm={confirm} onCancel={() => setPending(null)}>
          <p className={c.small}>{SE.resetAllText}</p>
        </ConfirmDialog>
      )}
      {pending?.kind === 'stage' && (
        <ConfirmDialog title={`Сбросить этап ${pending.stage}?`} confirmLabel="Сбросить этап" cancelLabel={SE.cancel} danger onConfirm={confirm} onCancel={() => setPending(null)}>
          <p className={c.small}>«{ru.stages[pending.stage].title}»: {SE.resetStageHint} Это нельзя отменить.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

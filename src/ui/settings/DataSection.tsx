import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import type { Progress, Settings } from '../../domain/types';
import { emptyProgress, resetStage, totalAnswers } from '../../domain/progress';
import { buildExport, exportFileName, parseImport, type ImportResult } from '../../storage/exportImport';
import { useAppStore } from '../../app/store';
import { Button, Checkbox, Modal } from '../components';
import { ru } from '../../i18n/ru';

const SE = ru.settings;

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
      setMsg({ kind: 'err', text: SE.readError });
      return;
    }
    const r = parseImport(text);
    if (!r.ok) {
      setMsg({ kind: 'err', text: ru.importErrors[r.error] });
      return;
    }
    setApplySettings(true);
    setPending({ kind: 'import', result: r, fileName: f.name });
  };

  const cancel = () => setPending(null);

  const confirm = () => {
    if (!pending) return;
    const now = new Date().toISOString();
    let text: string;
    if (pending.kind === 'import') {
      setProgress(pending.result.progress);
      if (applySettings && pending.result.settings) setSettings(pending.result.settings as Settings);
      text = SE.imported;
    } else if (pending.kind === 'all') {
      setProgress(emptyProgress(now));
      text = SE.resetDone;
    } else {
      const next: Progress = { ...resetStage(progress, pending.stage), updatedAt: now };
      setProgress(next);
      text = SE.stageResetDone(pending.stage);
    }
    setPending(null);
    setMsg({ kind: 'ok', text });
  };

  let dialog: { title: string; confirmLabel: string; body: ReactNode } | null = null;
  if (pending?.kind === 'import')
    dialog = {
      title: SE.importTitle,
      confirmLabel: SE.importConfirm,
      body: (
        <>
          <dl className="settings-import">
            <div><dt>{SE.importFile}</dt><dd>{pending.fileName}</dd></div>
            <div><dt>{SE.importInFile}</dt><dd>{pending.result.answersInFile}</dd></div>
            <div><dt>{SE.importNow}</dt><dd>{answers}</dd></div>
          </dl>
          <p className="small">{SE.importReplace}</p>
          {pending.result.settings && <Checkbox checked={applySettings} onChange={setApplySettings} label={SE.importApplySettings} />}
        </>
      ),
    };
  else if (pending?.kind === 'all') dialog = { title: SE.resetAllTitle, confirmLabel: SE.resetAllConfirm, body: <p className="small">{SE.resetAllText}</p> };
  else if (pending?.kind === 'stage')
    dialog = {
      title: SE.resetStageTitle(pending.stage),
      confirmLabel: SE.resetStageConfirm,
      body: <p className="small">{SE.resetStageText(ru.stages[pending.stage].title)}</p>,
    };

  return (
    <>
      <h2 className="section-title" id="data-h">{SE.data}</h2>
      <section className="card stack" aria-labelledby="data-h">
        <p className="small muted">{SE.dataNote}</p>
        <p className="small">
          {SE.saved}: <b>{answers}</b>.
        </p>
        <div className="row">
          <Button onClick={onExport}>{SE.export}</Button>
          <Button onClick={() => fileRef.current?.click()}>{SE.import}</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
        </div>
        <div role="status" aria-live="polite">
          {msg && <p className={`small settings-msg is-${msg.kind}`}>{msg.text}</p>}
        </div>

        <div className="settings-reset stack-sm">
          <h3>{SE.resetByStage}</h3>
          <p className="small muted">{SE.resetStageHint}</p>
          <div className="row">
            {ru.stages.map((st) => (
              <Button key={st.id} className="settings-stage-btn" onClick={() => setPending({ kind: 'stage', stage: st.id })}>
                {st.id}. {st.title}
              </Button>
            ))}
          </div>
        </div>
        <div className="row">
          <span className="spacer" />
          <Button variant="danger" onClick={() => setPending({ kind: 'all' })}>
            {SE.reset}
          </Button>
        </div>
      </section>

      <Modal
        open={dialog !== null}
        onClose={cancel}
        title={dialog?.title}
        actions={
          <>
            <Button onClick={cancel} data-autofocus>
              {ru.cancel}
            </Button>
            <Button variant="danger" onClick={confirm}>
              {dialog?.confirmLabel}
            </Button>
          </>
        }
      >
        <div className="stack-sm">{dialog?.body}</div>
      </Modal>
    </>
  );
}

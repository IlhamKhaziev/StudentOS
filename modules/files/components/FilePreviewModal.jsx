import { useEffect, useState } from 'react';
import { Download, FileCog, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { formatDateTime, formatSize, getExtension } from '../filesUtils';
import { formatShortDate } from '../../../utils/date';
import TagInput from './TagInput';

const MAX_TEXT_CHARS = 200000;
const MAX_PREVIEW_BYTES = 200 * 1024 * 1024; // крупнее не открываем в окне: только скачивание

// Скачивание: создаём временную ссылку на Blob и кликаем по ней.
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Для больших файлов ссылку освобождаем не сразу: браузер читает Blob с диска во время скачивания.
  setTimeout(() => URL.revokeObjectURL(url), blob.size > 50 * 1024 * 1024 ? 10 * 60 * 1000 : 30 * 1000);
}

export default function FilePreviewModal({ file, pathLabel, store, onClose, notify, onConvert }) {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState({ status: 'loading', url: null, text: '', truncated: false, blob: null });
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    let alive = true;
    let objectUrl = null;
    setState({ status: 'loading', url: null, text: '', truncated: false, blob: null });
    store
      .readFile(file)
      .then(async (blob) => {
        if (!alive) return;
        if (file.kind === 'text') {
          // Читаем только начало: файл в сотни мегабайт не должен подвесить вкладку.
          const text = await blob.slice(0, MAX_TEXT_CHARS * 4).text();
          if (alive) setState({ status: 'ready', url: null, text: text.slice(0, MAX_TEXT_CHARS), truncated: blob.size > MAX_TEXT_CHARS * 2 || text.length > MAX_TEXT_CHARS, blob });
        } else if (blob.size > MAX_PREVIEW_BYTES || !['image', 'pdf', 'media'].includes(file.kind)) {
          setState({ status: 'ready', url: null, text: '', truncated: false, blob });
        } else {
          objectUrl = URL.createObjectURL(blob);
          setState({ status: 'ready', url: objectUrl, text: '', truncated: false, blob });
        }
      })
      .catch(() => alive && setState({ status: 'error', url: null, text: '', truncated: false, blob: null }));
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id]);

  const startRename = () => {
    const ext = getExtension(file.name);
    setName(ext ? file.name.slice(0, -(ext.length + 1)) : file.name);
    setNameError('');
    setRenaming(true);
  };

  const submitRename = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const ext = getExtension(file.name);
    const result = store.renameFile(file.id, ext ? `${name.trim()}.${ext}` : name.trim());
    if (result.ok) {
      setRenaming(false);
      notify(t('files.notices.renamed'));
    } else {
      setNameError(t(`files.errors.${result.code}`));
    }
  };

  const remove = () => {
    store.deleteFile(file.id);
    notify(t('files.notices.movedToTrash'));
    onClose();
  };

  const lang = i18n.resolvedLanguage;
  const ext = getExtension(file.name);

  let body;
  if (state.status === 'loading') body = <p className="py-16 text-center text-sm text-muted">{t('common.loading')}</p>;
  else if (state.status === 'error') body = <p className="py-16 text-center text-sm text-red-500">{t('files.preview.loadError')}</p>;
  else if (!state.url && file.kind !== 'text') body = <p className="py-16 text-center text-sm text-muted">{file.size > MAX_PREVIEW_BYTES ? t('files.preview.tooBig') : t('files.preview.unavailable')}</p>;
  else if (file.kind === 'image') body = <img src={state.url} alt={file.name} onError={() => setState((s) => ({ ...s, url: null }))} className="mx-auto max-h-[60vh] max-w-full rounded-lg object-contain" />;
  else if (file.kind === 'media') {
    body = /^audio\//.test(file.mime)
      ? <audio src={state.url} controls className="w-full"><track kind="captions" /></audio>
      : <video src={state.url} controls className="mx-auto max-h-[60vh] max-w-full rounded-lg"><track kind="captions" /></video>;
  } else if (file.kind === 'pdf') {
    body = (
      <object data={state.url} type="application/pdf" aria-label={file.name} className="h-[60vh] w-full rounded-lg border border-line">
        <p className="p-6 text-center text-sm text-muted">{t('files.preview.pdfFallback')}</p>
      </object>
    );
  } else if (file.kind === 'text') {
    body = (
      <>
        <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-subtle p-4 font-mono text-xs leading-relaxed">{state.text}</pre>
        {state.truncated && <p className="mt-2 text-xs text-muted">{t('files.preview.truncated')}</p>}
      </>
    );
  } else body = <p className="py-16 text-center text-sm text-muted">{t('files.preview.unavailable')}</p>;

  return (
    <Modal
      title={file.name}
      onClose={onClose}
      maxWidth="max-w-3xl"
      footer={
        <>
          <button type="button" onClick={remove} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">
            <Trash2 size={16} aria-hidden="true" />
            {t('files.actions.toTrash')}
          </button>
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" onClick={() => onConvert?.(file)} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm font-medium text-muted hover:text-ink" data-testid="open-convert">
              <FileCog size={16} aria-hidden="true" />
              {t('files.convert.open')}
            </button>
            {!renaming && (
              <button type="button" onClick={startRename} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm font-medium text-muted hover:text-ink">
                <Pencil size={16} aria-hidden="true" />
                {t('files.actions.rename')}
              </button>
            )}
            <button
              type="button"
              disabled={!state.blob}
              onClick={() => downloadBlob(state.blob, file.name)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 dark:text-stone-900"
            >
              <Download size={16} aria-hidden="true" />
              {t('files.actions.download')}
            </button>
          </div>
        </>
      }
    >
      <p className="break-words text-xs text-muted">
        {[pathLabel, ext.toUpperCase(), formatSize(file.size, t, lang), `${formatShortDate(file.createdAt.slice(0, 10))} ${formatDateTime(file.createdAt)}`].filter(Boolean).join(' · ')}
      </p>

      {renaming && (
        <form onSubmit={submitRename} className="space-y-2">
          <label htmlFor="rename-file" className="block text-xs font-semibold uppercase tracking-wide text-muted">{t('files.actions.rename')}</label>
          <div className="flex gap-2">
            <input
              id="rename-file"
              value={name}
              maxLength={100}
              autoFocus
              onChange={(e) => { setName(e.target.value); setNameError(''); }}
              aria-invalid={Boolean(nameError)}
              className="min-w-0 flex-1 rounded-xl border border-line bg-app px-3 py-2 text-sm focus:border-brand"
            />
            <span className="flex shrink-0 items-center text-sm text-muted">{ext && `.${ext}`}</span>
            <button type="submit" className="shrink-0 rounded-xl bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">{t('study.common.save')}</button>
            <button type="button" onClick={() => setRenaming(false)} className="shrink-0 rounded-xl border border-line px-3 py-2 text-sm text-muted hover:text-ink">{t('study.common.cancel')}</button>
          </div>
          {nameError && <p className="text-xs text-red-500">{nameError}</p>}
        </form>
      )}

      {body}

      <div>
        <label htmlFor="file-tags" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{t('files.tags.title')}</label>
        <TagInput id="file-tags" ariaLabel={t('files.tags.title')} tags={file.tags} onChange={(tags) => store.setFileTags(file.id, tags)} />
      </div>
    </Modal>
  );
}

import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Download, FileCog, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { MAX_CONVERT_BYTES, convertBlob, mimeForExt, modeFor, splitName, suggestionsFor, validateTargetExt } from '../convert';
import { ALLOWED_TYPES, formatSize } from '../filesUtils';
import { downloadBlob } from './FilePreviewModal';

const primary = 'rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 dark:text-stone-900';
const secondary = 'rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink disabled:opacity-50';

// Окно «Изменить формат»: подсказки по исходному расширению + любое своё; честно показывает, что произойдёт с содержимым.
export default function ConvertModal({ file, store, notify, onClose }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const { base, ext } = splitName(file.name);
  const suggestions = useMemo(() => suggestionsFor(ext), [ext]);
  const [target, setTarget] = useState(suggestions[0] || '');
  const [custom, setCustom] = useState('');
  const [onlyRename, setOnlyRename] = useState(false);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const chosen = (custom.trim() ? custom : target).trim().replace(/^\./, '').toLowerCase();
  const real = chosen ? modeFor(ext, chosen) === 'convert' : false;
  const mode = real && !onlyRename ? 'convert' : 'relabel';
  const check = chosen ? validateTargetExt(chosen, { allowMarkup: mode === 'convert' }) : { ok: false, code: 'empty' };
  const same = chosen === ext;
  const tooLarge = mode === 'convert' && file.size > MAX_CONVERT_BYTES;
  const storable = Boolean(ALLOWED_TYPES[chosen]);
  const needsAck = mode === 'relabel';
  const canRun = check.ok && !same && !tooLarge && (!needsAck || ack) && !busy;

  const errorText = (code) => t(`files.convert.errors.${code}`, { defaultValue: t('files.convert.errors.generic'), limit: formatSize(MAX_CONVERT_BYTES, t, lang) });
  const pick = (e) => { setTarget(e); setCustom(''); setError(''); setAck(false); };

  const run = async (how) => {
    setBusy(true);
    setError('');
    try {
      if (mode === 'relabel') {
        // «Скачать» для смены расширения отдаёт тот же файл под новым именем; «заменить» правит только имя в хранилище.
        if (how === 'download') downloadBlob(new Blob([await store.readFile(file)], { type: 'application/octet-stream' }), `${base}.${check.ext}`);
        else {
          const r = store.relabelFile(file.id, check.ext);
          if (!r.ok) throw Object.assign(new Error(r.code), { code: r.code });
          notify(t('files.convert.relabeled', { name: r.name }));
          onClose();
        }
      } else {
        const blob = await convertBlob(await store.readFile(file), ext, check.ext, base);
        if (how === 'download') {
          downloadBlob(blob, `${base}.${check.ext}`);
          notify(t('files.convert.downloaded', { name: `${base}.${check.ext}` }));
        } else {
          const r = await store.addBlobAsFile(blob, file, check.ext);
          if (!r.ok) throw Object.assign(new Error(r.code), { code: r.code });
          notify(t('files.convert.saved', { name: r.name }));
          onClose();
        }
      }
    } catch (err) {
      setError(errorText(err.code || 'generic'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t('files.convert.title')} onClose={onClose} maxWidth="max-w-xl" dismissible={!busy}
      footer={(
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={secondary}>{t('study.common.cancel')}</button>
          <button type="button" onClick={() => run('download')} disabled={!canRun} className={`${secondary} inline-flex items-center gap-1.5`} data-testid="convert-download">
            <Download size={15} aria-hidden="true" />{t('files.convert.download')}
          </button>
          {(mode === 'relabel' || storable) && (
            <button type="button" onClick={() => run('save')} disabled={!canRun} className={`${primary} inline-flex items-center gap-1.5`} data-testid="convert-save">
              <FileCog size={15} aria-hidden="true" />{t(mode === 'relabel' ? 'files.convert.replace' : 'files.convert.saveCopy')}
            </button>
          )}
        </div>
      )}>
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-lg bg-subtle px-2 py-1 font-mono text-xs">.{ext || '—'}</span>
        <ArrowRight size={15} className="text-muted" aria-hidden="true" />
        <span className="rounded-lg bg-brand-soft px-2 py-1 font-mono text-xs text-brand-ink" data-testid="convert-target">{chosen ? `.${chosen}` : '?'}</span>
        <span className="min-w-0 break-all text-xs text-muted">{file.name} · {formatSize(file.size, t, lang)}</span>
      </p>

      {suggestions.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{t('files.convert.popular')}</p>
          <div role="radiogroup" aria-label={t('files.convert.popular')} className="flex flex-wrap gap-1.5">
            {suggestions.map((e) => {
              const isReal = modeFor(ext, e) === 'convert';
              const on = !custom.trim() && target === e;
              return (
                <button key={e} type="button" role="radio" aria-checked={on} onClick={() => pick(e)} data-testid={`suggest-${e}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${on ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line text-muted hover:text-ink'}`}>
                  .{e}
                  <span className={`rounded-full px-1.5 py-px text-[10px] ${isReal ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'}`}>
                    {t(isReal ? 'files.convert.badgeReal' : 'files.convert.badgeRename')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="convert-custom" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{t('files.convert.custom')}</label>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted" aria-hidden="true">.</span>
          <input id="convert-custom" value={custom} maxLength={20} onChange={(e) => { setCustom(e.target.value); setError(''); setAck(false); }} placeholder={t('files.convert.customPlaceholder')}
            className="h-10 w-full min-w-0 rounded-xl border border-line bg-app px-3 text-sm focus:border-brand" data-testid="convert-custom" autoComplete="off" spellCheck={false} />
        </div>
      </div>

      {real && (
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input type="checkbox" checked={onlyRename} onChange={(e) => { setOnlyRename(e.target.checked); setAck(false); }} className="mt-0.5 h-4 w-4 accent-brand" data-testid="convert-only-rename" />
          <span>{t('files.convert.onlyRename')}</span>
        </label>
      )}

      {chosen && !check.ok && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-300" data-testid="convert-invalid">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{t(`files.convert.invalid.${check.code}`, { ext: `.${chosen}` })}
        </p>
      )}
      {check.ok && same && <p className="text-sm text-muted">{t('files.convert.same')}</p>}
      {tooLarge && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorText('tooLargeToConvert')}</p>}

      {check.ok && !same && !tooLarge && (mode === 'convert' ? (
        <p className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200" data-testid="convert-real">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{t('files.convert.realNote')}
        </p>
      ) : (
        <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200" data-testid="convert-relabel">
          <p className="flex items-start gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{t('files.convert.relabelNote', { from: `.${ext}`, to: `.${chosen}` })}</p>
          <label className="flex cursor-pointer items-start gap-2">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand" data-testid="convert-ack" />
            <span>{t('files.convert.ack')}</span>
          </label>
        </div>
      ))}
      {mode === 'convert' && check.ok && !same && !storable && <p className="text-xs text-muted">{t('files.convert.downloadOnly')}</p>}
      {busy && <p role="status" className="text-sm text-muted">{t('files.convert.working')}</p>}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400" data-testid="convert-error">{error}</p>}
    </Modal>
  );
}

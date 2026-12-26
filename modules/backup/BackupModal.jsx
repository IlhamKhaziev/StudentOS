import { useRef, useState } from 'react';
import { AlertTriangle, DatabaseBackup, Download, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { useToast } from '../../components/ui/ToastProvider';
import { buildBackup, downloadBackup, parseBackupFile, restoreBackup } from './backupUtils';

export const RESTORE_FLASH_KEY = 'studentos-restore-result';

const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white shadow-card hover:opacity-90 disabled:opacity-50 dark:text-stone-900';
const secondary = 'inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-card px-4 py-2 text-sm font-medium shadow-card hover:border-brand disabled:opacity-50';

// Управление резервной копией: экспорт в JSON и восстановление с проверкой и подтверждением.
export default function BackupModal({ onClose }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [includeFiles, setIncludeFiles] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // { backup, summary, name }
  const inputRef = useRef(null);

  const onExport = async () => {
    setBusy(true);
    try {
      const backup = await buildBackup({ includeFiles });
      downloadBackup(backup);
      toast(backup.skippedLarge ? t('backup.exportedSkipped', { value: backup.skippedLarge }) : t('backup.exported'));
    } catch {
      toast(t('backup.errors.exportFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const onPick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    setPending(null);
    const result = await parseBackupFile(file).catch(() => ({ ok: false, code: 'notJson' }));
    if (result.ok) setPending({ ...result, name: file.name });
    else setError(t(`backup.errors.${result.code}`, result.params));
    setBusy(false);
  };

  const onRestore = async () => {
    setBusy(true);
    try {
      const result = await restoreBackup(pending.backup);
      // Перезагрузка гарантирует, что ни один модуль не держит старое состояние в памяти.
      window.sessionStorage.setItem(RESTORE_FLASH_KEY, JSON.stringify(result));
      window.location.reload();
    } catch {
      setError(t('backup.errors.restoreFailed'));
      setPending(null);
      setBusy(false);
    }
  };

  const summary = pending?.summary;
  const date = summary?.exportedAt ? new Date(summary.exportedAt) : null;
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <Modal title={t('backup.title')} onClose={onClose}>
      <p className="text-sm text-muted">{t('backup.intro')}</p>

      <section className="rounded-xl border border-line p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Download size={16} className="text-brand" aria-hidden="true" />{t('backup.exportTitle')}</h3>
        <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm">
          <input type="checkbox" checked={includeFiles} onChange={(e) => setIncludeFiles(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-brand" />
          <span>{t('backup.includeFiles')}<span className="block text-xs text-muted">{t('backup.includeFilesHint')}</span></span>
        </label>
        <button type="button" onClick={onExport} disabled={busy} className={`${primary} mt-3 w-full sm:w-auto`}>
          <DatabaseBackup size={16} aria-hidden="true" />{t('backup.export')}
        </button>
      </section>

      <section className="rounded-xl border border-line p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Upload size={16} className="text-brand" aria-hidden="true" />{t('backup.importTitle')}</h3>
        <p className="mt-1 text-xs text-muted">{t('backup.importHint')}</p>
        <input ref={inputRef} type="file" accept=".json,application/json" onChange={onPick} className="hidden" data-testid="backup-input" />
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className={`${secondary} mt-3 w-full sm:w-auto`}>
          <Upload size={16} aria-hidden="true" />{t('backup.choose')}
        </button>

        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}

        {summary && (
          <div className="mt-3 animate-fade-in rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-500/40 dark:bg-amber-500/10">
            <p className="break-all text-sm font-medium">{pending.name}</p>
            {date && <p className="text-xs text-muted">{t('backup.createdAt', { date: `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}` })}</p>}
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-3">
              {['tasks', 'notes', 'files', 'transactions', 'applications'].map((k) => (
                <div key={k} className="flex justify-between gap-2"><dt className="min-w-0 text-muted">{t(`backup.counts.${k}`)}</dt><dd className="stat-num">{summary[k]}</dd></div>
              ))}
            </dl>
            {summary.files > summary.hasFileData && <p className="mt-2 text-xs text-amber-800 dark:text-amber-200">{t('backup.noFileData', { value: summary.files - summary.hasFileData })}</p>}
            <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200"><AlertTriangle size={14} className="mt-px shrink-0" aria-hidden="true" />{t('backup.warning')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={onRestore} disabled={busy} className={primary}>{t('backup.restore')}</button>
              <button type="button" onClick={() => setPending(null)} disabled={busy} className={secondary}>{t('study.common.cancel')}</button>
            </div>
          </div>
        )}
      </section>
    </Modal>
  );
}

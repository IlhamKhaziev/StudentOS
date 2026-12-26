import { useState } from 'react';
import { Folder, NotebookPen, RotateCcw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatShortDate } from '../../../utils/date';
import { TRASH_DAYS, daysLeftInTrash, formatSize } from '../filesUtils';
import FileIcon from './FileIcon';

function ItemIcon({ item }) {
  if (item.kind === 'file') return <FileIcon kind={item.fileKind} />;
  const Icon = item.kind === 'folder' ? Folder : NotebookPen;
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
      <Icon size={20} aria-hidden="true" />
    </span>
  );
}

export default function TrashTab({ store, notify }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const { trashItems } = store;
  const [confirm, setConfirm] = useState(null); // id элемента или 'all'

  const restore = (item) => {
    store.restoreItem(item);
    notify(t('files.notices.restored'));
  };
  const purge = (item) => {
    store.purgeItem(item);
    setConfirm(null);
    notify(t('files.notices.deletedForever'));
  };
  const emptyAll = () => {
    store.emptyTrash();
    setConfirm(null);
    notify(t('files.notices.trashEmptied'));
  };

  const details = (item) => {
    if (item.kind === 'folder') return t('files.trash.folderContents', { files: item.files, folders: item.subfolders });
    if (item.kind === 'file') return formatSize(item.size, t, lang);
    return '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-sm text-muted">{t('files.trash.info', { days: TRASH_DAYS })}</p>
        {trashItems.length > 0 &&
          (confirm === 'all' ? (
            <div className="flex items-center gap-2">
              <button type="button" onClick={emptyAll} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"><Trash2 size={16} aria-hidden="true" />{t('files.trash.confirmEmpty')}</button>
              <button type="button" onClick={() => setConfirm(null)} className="rounded-xl border border-line px-3 py-2 text-sm text-muted hover:text-ink">{t('study.common.cancel')}</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirm('all')} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"><Trash2 size={16} aria-hidden="true" />{t('files.trash.empty')}</button>
          ))}
      </div>

      {trashItems.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-4 py-12 text-center">
          <Trash2 size={32} className="text-muted" aria-hidden="true" />
          <p className="text-sm text-muted">{t('files.trash.isEmpty')}</p>
        </div>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {trashItems.map((item) => {
            const left = daysLeftInTrash(item.deletedAt);
            return (
              <li key={`${item.kind}-${item.id}`} className="flex flex-wrap items-center gap-3 px-3 py-3 sm:px-4">
                <ItemIcon item={item} />
                <div className="min-w-0 flex-1 basis-40">
                  <p className="break-words text-sm font-medium leading-snug">{item.name || t('files.notes.untitled')}</p>
                  <p className="text-xs text-muted">
                    {[t(`files.trash.kind.${item.kind}`), details(item)].filter(Boolean).join(' · ')}
                  </p>
                  <p className={`text-xs ${left <= 3 ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted'}`}>
                    {t('files.trash.deletedOn', { date: formatShortDate(item.deletedAt.slice(0, 10)) })} · {t('files.trash.daysLeft', { value: left })}
                  </p>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-2">
                  <button type="button" onClick={() => restore(item)} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:border-brand hover:text-brand">
                    <RotateCcw size={14} aria-hidden="true" />{t('files.trash.restore')}
                  </button>
                  {confirm === item.id ? (
                    <>
                      <button type="button" onClick={() => purge(item)} className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700">{t('files.trash.confirmDelete')}</button>
                      <button type="button" onClick={() => setConfirm(null)} className="rounded-xl border border-line px-3 py-1.5 text-xs text-muted hover:text-ink">{t('study.common.cancel')}</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirm(item.id)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">
                      <Trash2 size={14} aria-hidden="true" />{t('files.trash.deleteForever')}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

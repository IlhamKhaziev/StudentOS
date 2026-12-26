import { useCommand } from '../../utils/commands';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FolderPlus, NotebookPen, Trash2, UploadCloud, FolderOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocalStorageState } from '../../hooks/useLocalStorageState';
import FilesTab from './components/FilesTab';
import NotesTab from './components/NotesTab';
import TrashTab from './components/TrashTab';
import { formatSize } from './filesUtils';
import { useFilesStore } from './hooks/useFilesStore';

const TABS = [
  { id: 'files', icon: FolderOpen },
  { id: 'notes', icon: NotebookPen },
  { id: 'trash', icon: Trash2 },
];

export default function FilesPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const store = useFilesStore();
  const [tab, setTab] = useLocalStorageState('studentos-files-tab', 'files');
  const [command, setCommand] = useState(null);
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef(null);

  const notify = useCallback((text) => {
    setNotice(text);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 4000);
  }, []);
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const activeTab = TABS.some((x) => x.id === tab) ? tab : 'files';
  const run = (targetTab, type, payload) => {
    setTab(targetTab);
    setCommand({ type, payload, nonce: Date.now() });
  };
  const handled = useCallback(() => setCommand(null), []);
  useCommand('new', (payload) => run('notes', 'newNote', payload));

  const percent = Math.min(100, (store.usedBytes / store.maxBytes) * 100);
  const nearFull = percent >= 90;

  const actions = [
    { id: 'upload', icon: UploadCloud, tab: 'files', primary: true },
    { id: 'newNote', icon: NotebookPen, tab: 'notes' },
    { id: 'newFolder', icon: FolderPlus, tab: 'files' },
  ];

  return (
    <div className="mx-auto max-w-7xl animate-fade-in space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h2 className="page-title break-words">{t('files.title')}</h2>
          <p className="mt-1 text-sm text-muted">{t('files.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map(({ id, icon: Icon, tab: target, primary }) => (
            <button
              key={id}
              type="button"
              onClick={() => run(target, id)}
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition ${
                primary ? 'bg-brand text-white hover:opacity-90 dark:text-stone-900' : 'border border-line bg-card text-muted hover:border-brand hover:text-brand'
              }`}
            >
              <Icon size={16} className="shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">{t(`files.quick.${id}`)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Занятое место */}
      <div className="card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="font-medium">{t('files.storage.title')}</span>
          <span className={`tabular-nums ${nearFull ? 'font-semibold text-red-600 dark:text-red-400' : 'text-muted'}`}>
            {t('files.storage.used', { used: formatSize(store.usedBytes, t, lang), total: formatSize(store.maxBytes, t, lang) })}
          </span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} aria-label={t('files.storage.title')}>
          <div className={`h-full rounded-full transition-all ${nearFull ? 'bg-red-500' : 'bg-brand'}`} style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">{nearFull ? t('files.storage.nearFull') : t('files.storage.browserHint')}</p>
      </div>

      {notice && (
        <div role="status" aria-live="polite" className="rounded-xl border border-brand bg-brand-soft px-4 py-2.5 text-sm font-medium text-brand-ink animate-fade-in">
          {notice}
        </div>
      )}

      <div role="tablist" aria-label={t('files.tabs.label')} className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {TABS.map(({ id, icon: Icon }) => (
          <button
            key={id}
            id={`files-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            aria-controls={`files-panel-${id}`}
            onClick={() => setTab(id)}
            className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition sm:px-4 ${
              activeTab === id ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <Icon size={18} className="shrink-0" aria-hidden="true" />
            <span>{t(`files.tabs.${id}`)}</span>
            {id === 'trash' && store.trashItems.length > 0 && (
              <span className="rounded-full bg-subtle px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted">{store.trashItems.length}</span>
            )}
          </button>
        ))}
      </div>

      <div key={activeTab} className="animate-fade-in" role="tabpanel" id={`files-panel-${activeTab}`} aria-labelledby={`files-tab-${activeTab}`}>
        {activeTab === 'files' && <FilesTab store={store} notify={notify} command={command} onCommandHandled={handled} />}
        {activeTab === 'notes' && <NotesTab store={store} notify={notify} command={command} onCommandHandled={handled} />}
        {activeTab === 'trash' && <TrashTab store={store} notify={notify} />}
      </div>
    </div>
  );
}

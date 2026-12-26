import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown, ChevronRight, Download, FileCog, Folder, FolderOpen, FolderPlus, Home, Pencil, Search, SearchX, Trash2, UploadCloud, X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { formatShortDate } from '../../../utils/date';
import { STANDARD_TYPE_KEYS } from '../filesDefaults';
import {
  ACCEPT_ATTR, FILE_KINDS, MAX_DEPTH, MAX_FILE_BYTES, descendantIds, folderDepth, folderPath, formatSize,
} from '../filesUtils';
import FileIcon from './FileIcon';
import ConvertModal from './ConvertModal';
import FilePreviewModal, { downloadBlob } from './FilePreviewModal';

const selectClass = 'h-10 min-w-0 rounded-xl border border-line bg-card px-3 text-sm text-ink focus:border-brand';

function FolderModal({ mode, depth, initialName, onSubmit, onClose }) {
  const { t } = useTranslation();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState(false);
  const level = Math.min(depth, 3);
  const title = mode === 'rename' ? t('files.folderModal.renameTitle') : t(`files.folderModal.create${level}`);

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setError(true);
    return onSubmit(name.trim().slice(0, 60));
  };

  return (
    <Modal
      title={title}
      onClose={onClose}
      onSubmit={submit}
      maxWidth="max-w-md"
      footer={
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink">{t('study.common.cancel')}</button>
          <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">{t('study.common.save')}</button>
        </div>
      }
    >
      <div>
        <label htmlFor="folder-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{t('files.folderModal.name')}</label>
        <input
          id="folder-name"
          value={name}
          maxLength={60}
          onChange={(e) => { setName(e.target.value); setError(false); }}
          placeholder={t(`files.folderModal.placeholder${level}`)}
          aria-invalid={error}
          className={`w-full rounded-xl border bg-app px-3 py-2 text-sm focus:border-brand ${error ? 'border-red-500' : 'border-line'}`}
        />
        {error && <p className="mt-1 text-xs text-red-500">{t('files.errors.folderNameEmpty')}</p>}
      </div>
    </Modal>
  );
}

function TreeNode({ folder, folders, currentId, expanded, toggle, onSelect, level }) {
  const children = folders.filter((f) => f.parentId === folder.id);
  const open = expanded.has(folder.id);
  const selected = currentId === folder.id;
  return (
    <li>
      <div className={`flex items-center rounded-lg ${selected ? 'bg-brand-soft text-brand-ink' : 'text-muted hover:bg-subtle hover:text-ink'}`} style={{ paddingLeft: level * 12 }}>
        {children.length > 0 ? (
          <button type="button" onClick={() => toggle(folder.id)} aria-expanded={open} aria-label={folder.name} className="shrink-0 p-1.5">
            {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
          </button>
        ) : (
          <span className="w-[26px] shrink-0" />
        )}
        <button type="button" onClick={() => onSelect(folder.id)} aria-current={selected ? 'page' : undefined} className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pr-2 text-left text-sm">
          {selected || open ? <FolderOpen size={16} className="shrink-0" aria-hidden="true" /> : <Folder size={16} className="shrink-0" aria-hidden="true" />}
          <span className="min-w-0 truncate" title={folder.name}>{folder.name}</span>
        </button>
      </div>
      {open && children.length > 0 && (
        <ul>
          {children.map((c) => (
            <TreeNode key={c.id} folder={c} folders={folders} currentId={currentId} expanded={expanded} toggle={toggle} onSelect={onSelect} level={level + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function FilesTab({ store, notify, command, onCommandHandled }) {
  const { t, i18n } = useTranslation();
  const { folders, files } = store;
  const lang = i18n.resolvedLanguage;
  const inputRef = useRef(null);

  const [currentId, setCurrentId] = useState(null);
  const [expanded, setExpanded] = useState(() => new Set(['demo-sem1', 'demo-math']));
  const [filters, setFilters] = useState({ q: '', kind: 'all', tag: 'all' });
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [rejections, setRejections] = useState([]);
  const [folderModal, setFolderModal] = useState(null); // { mode: 'create' | 'rename', folder? }
  const [previewId, setPreviewId] = useState(null);
  const [convertId, setConvertId] = useState(null);
  const [progress, setProgress] = useState(null); // { index, total, name, size }
  const [treeOpen, setTreeOpen] = useState(false);

  // Если текущая папка исчезла (удалена) — возвращаемся в корень.
  const current = folders.find((f) => f.id === currentId) || null;
  useEffect(() => {
    if (currentId && !current) setCurrentId(null);
  }, [currentId, current]);

  const depth = folderDepth(folders, current?.id); // 0 — корень
  const path = useMemo(() => folderPath(folders, current?.id), [folders, current]);
  const subfolders = folders.filter((f) => f.parentId === (current?.id ?? null));
  const allTags = useMemo(() => [...new Set(files.flatMap((f) => f.tags))].sort((a, b) => a.localeCompare(b)), [files]);
  const searching = filters.q.trim() !== '' || filters.kind !== 'all' || filters.tag !== 'all';

  const visibleFiles = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const base = searching ? files : files.filter((f) => f.folderId === (current?.id ?? null));
    return base
      .filter(
        (f) =>
          (!q || f.name.toLowerCase().includes(q) || f.tags.some((tag) => tag.toLowerCase().includes(q))) &&
          (filters.kind === 'all' || f.kind === filters.kind) &&
          (filters.tag === 'all' || f.tags.includes(filters.tag)),
      )
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [files, current, filters, searching]);

  const countIn = (folderId) => {
    const ids = new Set([folderId, ...descendantIds(folders, folderId)]);
    return files.filter((f) => ids.has(f.folderId)).length;
  };
  const pathLabel = (folderId) => folderPath(folders, folderId).map((f) => f.name).join(' / ');

  const navigate = (id) => {
    setCurrentId(id);
    setFilters({ q: '', kind: 'all', tag: 'all' });
    if (id) setExpanded((prev) => new Set([...prev, ...folderPath(folders, id).map((f) => f.id)]));
    setTreeOpen(false);
  };
  const toggle = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /* ---------- Загрузка ---------- */

  const upload = async (list) => {
    if (!list || list.length === 0) return;
    setUploading(true);
    try {
      const { accepted, rejected } = await store.uploadFiles(list, current?.id ?? null, setProgress);
      setRejections(rejected);
      if (accepted.length) notify(t('files.notices.uploaded', { value: accepted.length }));
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    upload(e.dataTransfer.files);
  };

  const reasonText = (r) =>
    t(`files.errors.${r.code}`, {
      ...r.params,
      name: r.name,
      limit: r.params?.limit ? formatSize(r.params.limit, t, lang) : '',
    });

  // Команды быстрых действий из шапки модуля.
  useEffect(() => {
    if (!command) return;
    if (command.type === 'upload') inputRef.current?.click();
    if (command.type === 'newFolder') setFolderModal({ mode: 'create' });
    onCommandHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command]);

  const saveFolder = (name) => {
    if (folderModal.mode === 'rename') {
      store.renameFolder(folderModal.folder.id, name);
    } else {
      store.createFolder(current?.id ?? null, name);
      if (current) setExpanded((prev) => new Set([...prev, current.id]));
      notify(t('files.notices.folderCreated', { name }));
    }
    setFolderModal(null);
  };

  const createStandardFolders = () => {
    STANDARD_TYPE_KEYS.forEach((key) => {
      const name = t(`files.types.${key}`);
      if (!subfolders.some((f) => f.name === name)) store.createFolder(current.id, name);
    });
    setExpanded((prev) => new Set([...prev, current.id]));
  };

  const removeFolder = (folder) => {
    store.deleteFolder(folder.id);
    notify(t('files.notices.movedToTrash'));
  };

  const quickDownload = async (file) => {
    try {
      downloadBlob(await store.readFile(file), file.name);
    } catch {
      notify(t('files.preview.loadError'));
    }
  };

  const previewFile = files.find((f) => f.id === previewId);
  const convertFile = files.find((f) => f.id === convertId);
  const canCreateFolder = depth < MAX_DEPTH;
  const rootFolders = folders.filter((f) => !f.parentId);

  const tree = (
    <nav aria-label={t('files.tree.title')}>
      <ul className="space-y-0.5">
        <li>
          <button
            type="button"
            onClick={() => navigate(null)}
            aria-current={!current ? 'page' : undefined}
            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${!current ? 'bg-brand-soft text-brand-ink' : 'text-muted hover:bg-subtle hover:text-ink'}`}
          >
            <Home size={16} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{t('files.tree.root')}</span>
          </button>
        </li>
        {rootFolders.map((f) => (
          <TreeNode key={f.id} folder={f} folders={folders} currentId={current?.id ?? null} expanded={expanded} toggle={toggle} onSelect={navigate} level={0} />
        ))}
      </ul>
    </nav>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Дерево папок */}
      <aside className="min-w-0">
        <button
          type="button"
          onClick={() => setTreeOpen((v) => !v)}
          aria-expanded={treeOpen}
          className="card flex w-full items-center justify-between gap-2 px-4 py-3 text-sm font-medium lg:hidden"
        >
          <span className="flex min-w-0 items-center gap-2"><Folder size={16} className="shrink-0" aria-hidden="true" /><span className="truncate">{t('files.tree.title')}</span></span>
          {treeOpen ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
        </button>
        <div className={`card mt-2 max-h-[70vh] overflow-y-auto p-2 lg:sticky lg:top-0 lg:mt-0 lg:block ${treeOpen ? 'block' : 'hidden'}`}>{tree}</div>
      </aside>

      <div className="min-w-0 space-y-4">
        {/* Хлебные крошки */}
        <nav aria-label={t('files.tree.breadcrumbs')} className="flex flex-wrap items-center gap-1 text-sm">
          <button type="button" onClick={() => navigate(null)} className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 ${!current ? 'font-semibold' : 'text-muted hover:text-ink'}`}>
            <Home size={14} aria-hidden="true" />{t('files.tree.root')}
          </button>
          {path.map((f, i) => (
            <span key={f.id} className="inline-flex min-w-0 items-center gap-1">
              <ChevronRight size={14} className="shrink-0 text-muted" aria-hidden="true" />
              <button type="button" onClick={() => navigate(f.id)} aria-current={i === path.length - 1 ? 'page' : undefined} className={`max-w-[180px] truncate rounded-lg px-2 py-1 ${i === path.length - 1 ? 'font-semibold' : 'text-muted hover:text-ink'}`}>
                {f.name}
              </button>
            </span>
          ))}
        </nav>

        {/* Зона загрузки */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget) || setDragging(false)}
          onDrop={onDrop}
          className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${dragging ? 'border-brand bg-brand-soft' : 'border-line bg-card'}`}
        >
          <UploadCloud size={28} className={`mx-auto ${dragging ? 'text-brand' : 'text-muted'}`} aria-hidden="true" />
          <p className="mt-2 break-words text-sm font-medium" role="status" data-testid="upload-status">
            {uploading ? (progress ? t('files.upload.progress', { index: progress.index + 1, total: progress.total, name: progress.name, size: formatSize(progress.size, t, lang) }) : t('files.upload.uploading')) : t('files.upload.drop')}
          </p>
          <p className="mt-0.5 text-xs text-muted">{t('files.upload.hint', { limit: formatSize(MAX_FILE_BYTES, t, lang) })}</p>
          <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60 dark:text-stone-900">
            {t('files.upload.choose')}
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT_ATTR}
            className="sr-only"
            tabIndex={-1}
            aria-label={t('files.upload.choose')}
            onChange={(e) => { upload(e.target.files); e.target.value = ''; }}
          />
        </div>

        {rejections.length > 0 && (
          <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold">{t('files.errors.title', { value: rejections.length })}</p>
              <button type="button" onClick={() => setRejections([])} aria-label={t('study.common.close')} className="shrink-0 rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-500/20"><X size={16} aria-hidden="true" /></button>
            </div>
            <ul className="mt-2 space-y-1">
              {rejections.map((r, i) => (
                <li key={`${r.name}-${i}`} className="break-words">{reasonText(r)}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Поиск и фильтры */}
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-0 sm:min-w-[200px] sm:flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              placeholder={t('files.search.placeholder')}
              aria-label={t('files.search.placeholder')}
              className="h-10 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-brand"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:flex">
            <select value={filters.kind} onChange={(e) => setFilters((f) => ({ ...f, kind: e.target.value }))} aria-label={t('files.search.kindFilter')} className={selectClass}>
              <option value="all">{t('files.search.allKinds')}</option>
              {FILE_KINDS.map((k) => <option key={k} value={k}>{t(`files.kinds.${k}`)}</option>)}
            </select>
            <select value={filters.tag} onChange={(e) => setFilters((f) => ({ ...f, tag: e.target.value }))} aria-label={t('files.search.tagFilter')} className={selectClass}>
              <option value="all">{t('files.search.allTags')}</option>
              {allTags.map((tag) => <option key={tag} value={tag}>#{tag}</option>)}
            </select>
          </div>
          {canCreateFolder && (
            <button type="button" onClick={() => setFolderModal({ mode: 'create' })} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-card px-4 text-sm font-medium text-muted transition hover:border-brand hover:text-brand">
              <FolderPlus size={16} className="shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">{t('files.actions.newFolder')}</span>
            </button>
          )}
        </div>

        {/* Подпапки */}
        {!searching && subfolders.length > 0 && (
          <section aria-label={t('files.folders.title')}>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {subfolders.map((f) => (
                <li key={f.id} className="card flex items-center gap-2 p-3">
                  <button type="button" onClick={() => navigate(f.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"><Folder size={20} aria-hidden="true" /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium" title={f.name}>{f.name}</span>
                      <span className="block text-xs text-muted">{t('files.folders.filesCount', { value: countIn(f.id) })}</span>
                    </span>
                  </button>
                  <button type="button" onClick={() => setFolderModal({ mode: 'rename', folder: f })} aria-label={t('files.actions.rename')} title={t('files.actions.rename')} className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink"><Pencil size={15} aria-hidden="true" /></button>
                  <button type="button" onClick={() => removeFolder(f)} aria-label={t('files.actions.toTrash')} title={t('files.actions.toTrash')} className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"><Trash2 size={15} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!searching && current && depth === 2 && subfolders.length === 0 && (
          <button type="button" onClick={createStandardFolders} className="text-sm font-medium text-brand hover:underline">
            {t('files.folders.createStandard')}
          </button>
        )}

        {/* Файлы */}
        {visibleFiles.length === 0 ? (
          <div className="card flex flex-col items-center gap-2 px-4 py-10 text-center">
            <SearchX size={28} className="text-muted" aria-hidden="true" />
            <p className="text-sm text-muted">{searching ? t('files.list.noResults') : subfolders.length > 0 ? t('files.list.noFilesHere') : t('files.list.empty')}</p>
            {searching && (
              <button type="button" onClick={() => setFilters({ q: '', kind: 'all', tag: 'all' })} className="text-sm font-medium text-brand hover:underline">{t('files.search.reset')}</button>
            )}
          </div>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {visibleFiles.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                <FileIcon kind={f.kind} />
                <button type="button" onClick={() => setPreviewId(f.id)} className="min-w-0 flex-1 text-left" aria-label={`${t('files.actions.preview')}: ${f.name}`}>
                  <span className="block break-words text-sm font-medium leading-snug">{f.name}</span>
                  <span className="block text-xs text-muted">
                    {formatSize(f.size, t, lang)} · {formatShortDate(f.createdAt.slice(0, 10))}
                    {searching && f.folderId && ` · ${pathLabel(f.folderId)}`}
                  </span>
                  {f.tags.length > 0 && (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {f.tags.map((tag) => <span key={tag} className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-ink">#{tag}</span>)}
                    </span>
                  )}
                </button>
                <button type="button" onClick={() => setConvertId(f.id)} aria-label={`${t('files.convert.open')}: ${f.name}`} title={t('files.convert.open')} className="shrink-0 rounded-lg p-2 text-muted hover:bg-subtle hover:text-ink" data-testid="row-convert"><FileCog size={16} aria-hidden="true" /></button>
                <button type="button" onClick={() => quickDownload(f)} aria-label={`${t('files.actions.download')}: ${f.name}`} title={t('files.actions.download')} className="shrink-0 rounded-lg p-2 text-muted hover:bg-subtle hover:text-ink"><Download size={16} aria-hidden="true" /></button>
                <button type="button" onClick={() => { store.deleteFile(f.id); notify(t('files.notices.movedToTrash')); }} aria-label={`${t('files.actions.toTrash')}: ${f.name}`} title={t('files.actions.toTrash')} className="shrink-0 rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"><Trash2 size={16} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {folderModal && (
        <FolderModal
          key={folderModal.folder?.id ?? 'new'}
          mode={folderModal.mode}
          depth={folderModal.mode === 'rename' ? folderDepth(folders, folderModal.folder.id) - 1 : depth}
          initialName={folderModal.folder?.name ?? ''}
          onSubmit={saveFolder}
          onClose={() => setFolderModal(null)}
        />
      )}
      {previewFile && (
        <FilePreviewModal key={previewFile.id} file={previewFile} pathLabel={pathLabel(previewFile.folderId)} store={store} notify={notify} onClose={() => setPreviewId(null)} onConvert={(f) => { setPreviewId(null); setConvertId(f.id); }} />
      )}
      {convertFile && <ConvertModal key={convertFile.id} file={convertFile} store={store} notify={notify} onClose={() => setConvertId(null)} />}
    </div>
  );
}

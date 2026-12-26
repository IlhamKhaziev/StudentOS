import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, BookOpen, Bold, CalendarClock, CheckSquare, Code, Download, Eye, Heading, Italic, List, ListChecks, NotebookPen, Pencil, Pin, PinOff, Plus, Quote, Search, Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { formatShortDate } from '../../../utils/date';
import { folderPath, formatDateTime, sanitizeFileName } from '../filesUtils';
import { applyFormat, plainSnippet, toggleTaskLine } from '../markdownUtils';
import { downloadBlob } from './FilePreviewModal';
import MarkdownView from './MarkdownView';
import TagInput from './TagInput';
import TemplateModal from './TemplateModal';
import { openLinked, useStudyLinks } from '../noteLinks';

const fieldClass = 'w-full rounded-xl border border-line bg-app px-3 py-2 text-sm placeholder:text-muted/70 focus:border-brand';
const AUTOSAVE_MS = 600;

const TOOLS = [
  { kind: 'bold', icon: Bold, key: 'bold' },
  { kind: 'italic', icon: Italic, key: 'italic' },
  { kind: 'heading', icon: Heading, key: 'heading' },
  { kind: 'list', icon: List, key: 'list' },
  { kind: 'checklist', icon: CheckSquare, key: 'checklist' },
  { kind: 'quote', icon: Quote, key: 'quote' },
  { kind: 'code', icon: Code, key: 'code' },
];

function NoteEditor({ note, folderOptions, links, onChange, onDelete, onBack }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [draft, setDraft] = useState({ title: note.title, body: note.body, tags: note.tags, folderId: note.folderId, pinned: note.pinned, subject: note.subject, taskId: note.taskId, classId: note.classId });
  const [mode, setMode] = useState('edit');
  const [status, setStatus] = useState({ state: 'saved', at: note.updatedAt });
  const textareaRef = useRef(null);
  const pendingSelection = useRef(null);
  const timer = useRef(null);
  const dirty = useRef(false);
  const latest = useRef(draft);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    onChangeRef.current(note.id, latest.current);
    setStatus({ state: 'saved', at: new Date().toISOString() });
  }, [note.id]);

  const edit = useCallback(
    (patch) => {
      latest.current = { ...latest.current, ...patch };
      setDraft(latest.current);
      dirty.current = true;
      setStatus((s) => ({ ...s, state: 'saving' }));
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, AUTOSAVE_MS);
    },
    [flush],
  );

  // Сохраняем при уходе со страницы и при смене заметки (размонтирование).
  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  useEffect(() => {
    if (pendingSelection.current && textareaRef.current) {
      const { start, end } = pendingSelection.current;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(start, end);
      pendingSelection.current = null;
    }
  });

  const format = (kind) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const result = applyFormat(kind, draft.body, ta.selectionStart, ta.selectionEnd, t(`files.notes.placeholders.${kind}`, { defaultValue: '' }));
    pendingSelection.current = { start: result.start, end: result.end };
    edit({ body: result.value });
  };

  const onKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') { e.preventDefault(); format('bold'); }
      if (k === 'i') { e.preventDefault(); format('italic'); }
    }
  };

  const exportNote = () => {
    const name = sanitizeFileName(draft.title || t('files.notes.untitled')) || 'note';
    downloadBlob(new Blob([`# ${draft.title}\n\n${draft.body}`], { type: 'text/markdown;charset=utf-8' }), `${name}.md`);
  };

  const statusText =
    status.state === 'saving'
      ? t('files.notes.saving')
      : t('files.notes.saved', { time: formatDateTime(status.at) });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4">
        <button type="button" onClick={() => { flush(); onBack(); }} aria-label={t('files.notes.back')} className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink md:hidden">
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <p className="min-w-0 flex-1 truncate text-xs text-muted" role="status" aria-live="polite">{statusText}</p>
        <div role="group" aria-label={t('files.notes.mode')} className="inline-flex shrink-0 rounded-lg bg-subtle p-0.5">
          {[{ id: 'edit', icon: Pencil }, { id: 'preview', icon: Eye }].map(({ id, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${mode === id ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
              <Icon size={13} aria-hidden="true" />
              <span>{t(`files.notes.${id}`)}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => edit({ pinned: !draft.pinned })} aria-pressed={draft.pinned} aria-label={t(draft.pinned ? 'files.notes.unpin' : 'files.notes.pin')} title={t(draft.pinned ? 'files.notes.unpin' : 'files.notes.pin')} className={`shrink-0 rounded-lg p-1.5 hover:bg-subtle ${draft.pinned ? 'text-brand' : 'text-muted hover:text-ink'}`} data-testid="note-pin">
          {draft.pinned ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}
        </button>
        <button type="button" onClick={exportNote} aria-label={t('files.notes.export')} title={t('files.notes.export')} className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink"><Download size={16} aria-hidden="true" /></button>
        <button type="button" onClick={() => { flush(); onDelete(note.id); }} aria-label={t('files.actions.toTrash')} title={t('files.actions.toTrash')} className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"><Trash2 size={16} aria-hidden="true" /></button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
        <input
          value={draft.title}
          maxLength={120}
          onChange={(e) => edit({ title: e.target.value })}
          placeholder={t('files.notes.titlePlaceholder')}
          aria-label={t('files.notes.titleLabel')}
          className="w-full bg-transparent text-xl font-bold placeholder:text-muted/60 focus:outline-none focus-visible:ring-0"
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="note-folder" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">{t('files.notes.folder')}</label>
            <select id="note-folder" value={draft.folderId || ''} onChange={(e) => edit({ folderId: e.target.value || null })} className={fieldClass}>
              <option value="">{t('files.notes.noFolder')}</option>
              {folderOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="note-tags" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">{t('files.tags.title')}</label>
            <TagInput id="note-tags" ariaLabel={t('files.tags.title')} tags={draft.tags} onChange={(tags) => edit({ tags })} />
          </div>
        </div>

        <div className="rounded-xl border border-line p-3" data-testid="note-links">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{t('files.links.title')}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { kind: 'subject', icon: BookOpen, value: draft.subject, key: 'subject', options: links.subjects.map((s) => ({ id: s, label: s })) },
              { kind: 'task', icon: ListChecks, value: draft.taskId, key: 'taskId', options: links.tasks.map((x) => ({ id: x.id, label: x.title })) },
              { kind: 'class', icon: CalendarClock, value: draft.classId, key: 'classId', options: links.classes.map((c) => ({ id: c.id, label: `${t(`study.schedule.days.${c.day}`)} ${c.start} · ${c.subject}` })) },
            ].map(({ kind, icon: Icon, value, key, options }) => {
              const known = !value || options.some((o) => o.id === value);
              return (
                <div key={kind} className="min-w-0">
                  <label htmlFor={`note-link-${kind}`} className="mb-1 block text-xs text-muted">{t(`files.links.${kind}`)}</label>
                  <div className="flex gap-1.5">
                    <select id={`note-link-${kind}`} value={value} onChange={(e) => edit({ [key]: e.target.value })} className={`${fieldClass} min-w-0`}>
                      <option value="">{t('files.links.none')}</option>
                      {!known && <option value={value}>{t('files.links.missing')}</option>}
                      {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                    </select>
                    <button type="button" disabled={!value || !known} onClick={() => { flush(); openLinked(navigate, kind, value); }} aria-label={t(`files.links.open.${kind}`)} title={t(`files.links.open.${kind}`)} className="shrink-0 rounded-xl border border-line px-2.5 text-muted hover:border-brand hover:text-brand disabled:opacity-40" data-testid={`open-${kind}`}>
                      <Icon size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {mode === 'edit' ? (
          <>
            <div role="toolbar" aria-label={t('files.notes.toolbar')} className="flex flex-wrap gap-1 rounded-xl bg-subtle p-1">
              {TOOLS.map(({ kind, icon: Icon, key }) => (
                <button key={kind} type="button" onClick={() => format(kind)} aria-label={t(`files.notes.tools.${key}`)} title={t(`files.notes.tools.${key}`)} className="rounded-lg p-2 text-muted transition hover:bg-card hover:text-ink">
                  <Icon size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
            <textarea
              ref={textareaRef}
              value={draft.body}
              onChange={(e) => edit({ body: e.target.value })}
              onKeyDown={onKeyDown}
              placeholder={t('files.notes.bodyPlaceholder')}
              aria-label={t('files.notes.bodyLabel')}
              spellCheck
              className="min-h-[320px] w-full resize-y rounded-xl border border-line bg-app p-3 font-mono text-sm leading-relaxed placeholder:text-muted/60 focus:border-brand"
            />
          </>
        ) : (
          <div className="min-h-[320px] rounded-xl border border-line p-4">
            {draft.body.trim() ? (
              <MarkdownView source={draft.body} taskLabel={t('files.notes.task')} onToggleTask={(line) => edit({ body: toggleTaskLine(draft.body, line) })} />
            ) : (
              <p className="text-sm text-muted">{t('files.notes.emptyPreview')}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function NotesTab({ store, notify, command, onCommandHandled }) {
  const { t, i18n } = useTranslation();
  const links = useStudyLinks();
  const [picker, setPicker] = useState(null); // null | { initial }
  const { notes, folders } = store;
  const [selectedId, setSelectedId] = useState(null);
  const [mobileView, setMobileView] = useState('list'); // 'list' | 'editor' — только на узких экранах
  const [filters, setFilters] = useState({ q: '', tag: 'all', subject: 'all' });

  const folderOptions = useMemo(
    () => folders.map((f) => ({ id: f.id, label: folderPath(folders, f.id).map((x) => x.name).join(' / ') })).sort((a, b) => a.label.localeCompare(b.label)),
    [folders],
  );
  const labelOf = (id) => folderOptions.find((o) => o.id === id)?.label;
  const allTags = useMemo(() => [...new Set(notes.flatMap((n) => n.tags))].sort((a, b) => a.localeCompare(b)), [notes]);
  const noteSubjects = useMemo(() => [...new Set(notes.map((n) => n.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [notes]);

  const list = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return notes
      .filter((n) => (!q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q) || n.subject.toLowerCase().includes(q) || n.tags.some((x) => x.toLowerCase().includes(q))) && (filters.tag === 'all' || n.tags.includes(filters.tag)) && (filters.subject === 'all' || n.subject === filters.subject))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (a.updatedAt < b.updatedAt ? 1 : -1));
  }, [notes, filters]);

  const selected = notes.find((n) => n.id === selectedId) || null;

  // На широком экране по умолчанию открываем самую свежую заметку.
  useEffect(() => {
    if (!selected && list.length > 0 && window.matchMedia('(min-width: 768px)').matches) setSelectedId(list[0].id);
    if (!selected && list.length === 0 && selectedId) setSelectedId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, list.length]);

  const create = useCallback((init) => {
    const id = store.createNote(null, init);
    setFilters({ q: '', tag: 'all', subject: 'all' });
    setSelectedId(id);
    setMobileView('editor');
  }, [store]);

  // Шаблон → заголовок и текст на текущем языке; связи подставляются в текст.
  const createFromTemplate = ({ template, subject, taskId, classId, taskTitle, classLabel, title }) => {
    const date = new Date().toLocaleDateString(i18n.resolvedLanguage === 'en' ? 'en-US' : 'ru-RU');
    const vars = { subject: subject || t('files.templates.noSubject'), date, task: taskTitle || '', cls: classLabel || '', interpolation: { escapeValue: false } };
    create({
      title: template === 'blank' ? (title || '') : t(`files.templates.${template}.title`, vars),
      body: template === 'blank' ? '' : t(`files.templates.${template}.body`, vars),
      tags: template === 'blank' ? [] : [t(`files.templates.${template}.tag`)],
      subject, taskId, classId,
    });
    setPicker(null);
  };

  useEffect(() => {
    if (!command) return;
    // С данными из других модулей (предмет, задача, занятие) — сразу выбор шаблона; без них — быстрая пустая заметка.
    if (command.type === 'newNote') {
      if (command.payload && typeof command.payload === 'object') setPicker({ initial: command.payload });
      else create();
    }
    onCommandHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command]);

  const remove = (id) => {
    store.deleteNote(id);
    setSelectedId(null);
    setMobileView('list');
    notify(t('files.notices.movedToTrash'));
  };

  return (
    <div className="card flex h-[calc(100dvh-17rem)] min-h-[520px] overflow-hidden">
      {/* Список */}
      <section aria-label={t('files.notes.list')} className={`min-w-0 flex-col border-line md:flex md:w-80 md:shrink-0 md:border-r ${mobileView === 'list' ? 'flex w-full' : 'hidden'}`}>
        <div className="space-y-2 border-b border-line p-3">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input type="search" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} placeholder={t('files.notes.search')} aria-label={t('files.notes.search')} className="h-10 w-full rounded-xl border border-line bg-app pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-brand" />
            </div>
            <button type="button" onClick={() => setPicker({ initial: null })} aria-label={t('files.notes.new')} title={t('files.notes.new')} data-testid="note-new" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white hover:opacity-90 dark:text-stone-900">
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
          {noteSubjects.length > 0 && (
            <select value={filters.subject} onChange={(e) => setFilters((f) => ({ ...f, subject: e.target.value }))} aria-label={t('files.links.filterSubject')} className="h-9 w-full rounded-xl border border-line bg-card px-3 text-sm focus:border-brand" data-testid="note-subject-filter">
              <option value="all">{t('files.links.allSubjects')}</option>
              {noteSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          {allTags.length > 0 && (
            <select value={filters.tag} onChange={(e) => setFilters((f) => ({ ...f, tag: e.target.value }))} aria-label={t('files.search.tagFilter')} className="h-9 w-full rounded-xl border border-line bg-card px-3 text-sm focus:border-brand">
              <option value="all">{t('files.search.allTags')}</option>
              {allTags.map((tag) => <option key={tag} value={tag}>#{tag}</option>)}
            </select>
          )}
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {list.length === 0 && (
            <li className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <NotebookPen size={28} className="text-muted" aria-hidden="true" />
              <p className="text-sm text-muted">{notes.length === 0 ? t('files.notes.empty') : t('files.notes.noResults')}</p>
            </li>
          )}
          {list.map((n) => {
            const active = n.id === selectedId;
            return (
              <li key={n.id}>
                <button type="button" onClick={() => { setSelectedId(n.id); setMobileView('editor'); }} aria-current={active ? 'true' : undefined} className={`block w-full border-b border-line px-4 py-3 text-left transition ${active ? 'bg-brand-soft' : 'hover:bg-subtle'}`}>
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {n.pinned && <Pin size={13} className="shrink-0 text-brand" aria-label={t('files.notes.pinned')} />}
                    <span className="min-w-0 truncate">{n.title || t('files.notes.untitled')}</span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 break-words text-xs text-muted">{plainSnippet(n.body) || t('files.notes.noText')}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                    <span>{formatShortDate(n.updatedAt.slice(0, 10))} {formatDateTime(n.updatedAt)}</span>
                    {labelOf(n.folderId) && <span className="max-w-full truncate">· {labelOf(n.folderId)}</span>}
                  </span>
                  {(n.subject || n.taskId || n.classId) && (
                    <span className="mt-1.5 flex flex-wrap gap-1 text-[11px] text-brand-ink">
                      {n.subject && <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-brand-soft px-2 py-0.5"><BookOpen size={10} aria-hidden="true" />{n.subject}</span>}
                      {n.taskId && <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5"><ListChecks size={10} aria-hidden="true" />{t('files.links.taskShort')}</span>}
                      {n.classId && <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5"><CalendarClock size={10} aria-hidden="true" />{t('files.links.classShort')}</span>}
                    </span>
                  )}
                  {n.tags.length > 0 && (
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {n.tags.slice(0, 3).map((tag) => <span key={tag} className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-muted">#{tag}</span>)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Редактор */}
      <section aria-label={t('files.notes.editor')} className={`min-w-0 flex-1 md:block ${mobileView === 'editor' ? 'block' : 'hidden'}`}>
        {selected ? (
          <NoteEditor key={selected.id} note={selected} folderOptions={folderOptions} links={links} onChange={store.updateNote} onDelete={remove} onBack={() => setMobileView('list')} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <NotebookPen size={32} className="text-muted" aria-hidden="true" />
            <p className="text-sm text-muted">{t('files.notes.selectHint')}</p>
            <button type="button" onClick={() => setPicker({ initial: null })} className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900"><Plus size={16} aria-hidden="true" />{t('files.notes.new')}</button>
          </div>
        )}
      </section>
      {picker && <TemplateModal links={links} initial={picker.initial} onPick={createFromTemplate} onClose={() => setPicker(null)} />}
    </div>
  );
}

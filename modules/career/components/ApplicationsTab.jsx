import { useMemo, useState } from 'react';
import { AlarmClock, CalendarDays, ExternalLink, LayoutGrid, List, Pencil, Plus, Search, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ApplicationModal from './ApplicationModal';
import { inputClass } from './FormParts';
import { STATUSES, STATUS_STYLES, newStage, safeUrl } from '../careerUtils';
import { daysUntil, formatShortDate, todayISO } from '../../../utils/date';
import { useCommand } from '../../../utils/commands';
import { useLocalStorageState } from '../../../hooks/useLocalStorageState';

const ACTIVE = ['applied', 'test', 'interview'];

function Card({ a, onEdit, onStatus }) {
  const { t } = useTranslation();
  const url = safeUrl(a.link);
  const testUrl = safeUrl(a.testLink);
  const left = a.testDeadline && ACTIVE.includes(a.status) ? daysUntil(a.testDeadline) : null;
  return (
    <li className="card card-lift flex min-w-0 flex-col gap-3 p-4" data-testid="app-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-semibold leading-snug">{a.position}</p>
          <p className="break-words text-sm text-muted">{a.company}</p>
        </div>
        <button type="button" onClick={() => onEdit(a)} aria-label={t('career.apps.edit')} title={t('career.apps.edit')} className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink"><Pencil size={16} aria-hidden="true" /></button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {a.date && <span className="inline-flex items-center gap-1"><CalendarDays size={13} aria-hidden="true" />{formatShortDate(a.date)}</span>}
        {a.salary && <span className="inline-flex min-w-0 items-center gap-1"><Wallet size={13} className="shrink-0" aria-hidden="true" /><span className="break-words">{a.salary}</span></span>}
        {url && <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline"><ExternalLink size={13} aria-hidden="true" />{t('career.apps.openLink')}</a>}
        {testUrl && <a href={testUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline"><ExternalLink size={13} aria-hidden="true" />{t('career.apps.openTest')}</a>}
      </div>
      {left !== null && (
        <p className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${left < 0 ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200' : left <= 2 ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200' : 'bg-subtle text-muted'}`} data-testid="test-deadline">
          <AlarmClock size={13} aria-hidden="true" />{t('career.apps.deadlineBadge', { date: formatShortDate(a.testDeadline), count: Math.abs(left) })}{left < 0 ? ` · ${t('career.apps.overdue')}` : ''}
        </p>
      )}
      {a.notes && <p className="line-clamp-3 whitespace-pre-line break-words text-sm text-muted">{a.notes}</p>}
      {a.interviewNotes && <p className="line-clamp-2 whitespace-pre-line break-words border-l-2 border-brand pl-2 text-xs text-muted">{a.interviewNotes}</p>}
      <div className="mt-auto">
        <label htmlFor={`st-${a.id}`} className="sr-only">{t('career.apps.status')}</label>
        <select id={`st-${a.id}`} value={a.status} onChange={(e) => onStatus(a.id, e.target.value)}
          className={`w-full cursor-pointer rounded-xl border-0 px-3 py-2 text-sm font-medium focus:outline-none ${STATUS_STYLES[a.status]}`}>
          {STATUSES.map((s) => <option key={s} value={s} className="bg-card text-ink">{t(`career.statuses.${s}`)}</option>)}
        </select>
      </div>
    </li>
  );
}

export default function ApplicationsTab({ applications, setApplications }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [onlyActive, setOnlyActive] = useState(false);
  const [sort, setSort] = useState('date');
  const [view, setView] = useLocalStorageState('studentos-career-apps-view', 'grid');
  const [modal, setModal] = useState(null); // null | 'new' | application
  useCommand('new', () => setModal('new'));

  const counts = useMemo(() => {
    const c = { all: applications.length };
    STATUSES.forEach((s) => { c[s] = applications.filter((a) => a.status === s).length; });
    return c;
  }, [applications]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cmp = {
      date: (a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt.localeCompare(a.createdAt),
      company: (a, b) => a.company.localeCompare(b.company),
      deadline: (a, b) => (a.testDeadline || '9999').localeCompare(b.testDeadline || '9999'),
    }[sort];
    return applications
      .filter((a) => (filter === 'all' || a.status === filter) && (!onlyActive || ACTIVE.includes(a.status)) && (!q || `${a.company} ${a.position}`.toLowerCase().includes(q)))
      .sort(cmp);
  }, [applications, filter, query, onlyActive, sort]);

  const stats = useMemo(() => {
    const done = applications.filter((a) => a.status !== 'applied').length;
    const deadlines = applications.filter((a) => a.testDeadline && ACTIVE.includes(a.status) && a.testDeadline >= todayISO()).length;
    return { active: applications.filter((a) => ACTIVE.includes(a.status)).length, offers: counts.offer, interviews: counts.interview, deadlines, progress: applications.length ? Math.round((done / applications.length) * 100) : 0 };
  }, [applications, counts]);

  const save = (app) => {
    setApplications((prev) => (prev.some((x) => x.id === app.id) ? prev.map((x) => (x.id === app.id ? app : x)) : [app, ...prev]));
    setModal(null);
  };
  const remove = (id) => { setApplications((prev) => prev.filter((x) => x.id !== id)); setModal(null); };
  // Смена статуса фиксирует этап с датой — так видна история отклика.
  const setStatus = (id, status) => setApplications((prev) => prev.map((x) => (x.id === id && x.status !== status ? { ...x, status, stages: [...(x.stages || []), newStage(status, todayISO())] } : x)));

  const toolbarBtn = (on) => `rounded-lg p-1.5 ${on ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}`;

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="apps-stats">
        {[['active', stats.active], ['interviews', stats.interviews], ['offers', stats.offers], ['deadlines', stats.deadlines]].map(([k, v]) => (
          <div key={k} className="card min-w-0 px-4 py-3"><dt className="truncate text-xs text-muted">{t(`career.apps.stats.${k}`)}</dt><dd className="text-xl font-bold">{v}</dd></div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('career.apps.search')} aria-label={t('career.apps.search')} className={`${inputClass} pl-9`} />
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('career.apps.sort.label')} className={`${inputClass} w-auto max-w-full`}>
          {['date', 'company', 'deadline'].map((s) => <option key={s} value={s}>{t(`career.apps.sort.${s}`)}</option>)}
        </select>
        <div role="group" aria-label={t('career.apps.view.label')} className="inline-flex rounded-xl bg-subtle p-1">
          <button type="button" aria-pressed={view !== 'board'} onClick={() => setView('grid')} aria-label={t('career.apps.view.grid')} title={t('career.apps.view.grid')} className={toolbarBtn(view !== 'board')}><List size={16} aria-hidden="true" /></button>
          <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')} aria-label={t('career.apps.view.board')} title={t('career.apps.view.board')} data-testid="view-board" className={toolbarBtn(view === 'board')}><LayoutGrid size={16} aria-hidden="true" /></button>
        </div>
        <button type="button" onClick={() => setModal('new')} data-testid="app-add" className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">
          <Plus size={16} aria-hidden="true" />{t('career.apps.add')}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t('career.apps.filter')} className="flex flex-wrap gap-2">
          {['all', ...STATUSES].map((s) => (
            <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${filter === s ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line text-muted hover:bg-subtle hover:text-ink'}`}>
              {t(s === 'all' ? 'career.apps.all' : `career.statuses.${s}`)}
              <span className="rounded-full bg-subtle px-1.5 text-[11px] text-ink">{counts[s]}</span>
            </button>
          ))}
        </div>
        <label className="ml-auto inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} data-testid="only-active" className="h-4 w-4 accent-brand" />{t('career.apps.onlyActive')}
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">{applications.length === 0 ? t('career.apps.empty') : t('career.apps.noResults')}</div>
      ) : view === 'board' ? (
        <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-5" data-testid="apps-board">
          {STATUSES.map((s) => {
            const col = visible.filter((a) => a.status === s);
            return (
              <section key={s} aria-label={t(`career.statuses.${s}`)} className="min-w-[230px] space-y-2 rounded-2xl bg-subtle/60 p-2.5">
                <h3 className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold ${STATUS_STYLES[s]}`}>{t(`career.statuses.${s}`)}<span>{col.length}</span></h3>
                <ul className="space-y-2">{col.map((a) => <Card key={a.id} a={a} onEdit={setModal} onStatus={setStatus} />)}</ul>
              </section>
            );
          })}
        </div>
      ) : (
        <ul className="stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{visible.map((a) => <Card key={a.id} a={a} onEdit={setModal} onStatus={setStatus} />)}</ul>
      )}

      {modal && <ApplicationModal application={modal === 'new' ? null : modal} onSave={save} onDelete={remove} onClose={() => setModal(null)} />}
    </div>
  );
}

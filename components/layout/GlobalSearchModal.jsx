import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen, Briefcase, CornerDownLeft, FileText, FolderOpen, GraduationCap, LayoutDashboard, NotebookPen, Repeat, Search, Target, Wallet, ReceiptText,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NAV_ITEMS } from '../../app/navigation';
import { readSnapshot } from '../../modules/dashboard/dashboardData';
import { setStorage } from '../../utils/storage';
import { buildSearchIndex, searchEntries } from './searchIndex';

const TYPE_ICONS = {
  task: GraduationCap, note: NotebookPen, file: FileText, transaction: ReceiptText, goal: Target, subscription: Repeat, application: Briefcase,
};
const GROUP_ICONS = { study: GraduationCap, files: FolderOpen, finance: Wallet, career: Briefcase, pages: LayoutDashboard };

// Командная палитра (Ctrl/Cmd + K): поиск по всем модулям и быстрые переходы.
export default function GlobalSearchModal({ onClose }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const lang = i18n.resolvedLanguage;

  const index = useMemo(() => buildSearchIndex(readSnapshot(), t, lang), [t, lang]);

  const rows = useMemo(() => {
    if (!query.trim()) {
      return NAV_ITEMS.map((n) => ({ id: `page-${n.id}`, group: 'pages', type: 'page', title: t(`nav.${n.id}`), subtitle: '', route: n.path, icon: n.icon }));
    }
    return searchEntries(index, query);
  }, [query, index, t]);

  const groups = useMemo(() => {
    const order = [];
    rows.forEach((r) => { if (!order.includes(r.group)) order.push(r.group); });
    return order.map((g) => ({ id: g, items: rows.filter((r) => r.group === g) }));
  }, [rows]);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  // Блокируем прокрутку страницы под палитрой.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const go = (row) => {
    if (!row) return;
    // Заранее выбираем нужную вкладку модуля — она читается при открытии страницы.
    if (row.tab) setStorage(row.tab[0], JSON.stringify(row.tab[1]));
    onClose();
    navigate(row.route, { state: { from: 'search' } });
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (rows.length) setActive((i) => (i + 1) % rows.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (rows.length) setActive((i) => (i - 1 + rows.length) % rows.length); }
    else if (e.key === 'Enter') { e.preventDefault(); go(rows[active]); }
    else if (e.key === 'Tab') e.preventDefault(); // фокус остаётся в поле поиска
  };

  let flat = -1;
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center animate-backdrop bg-stone-950/55 p-3 pt-[8vh] sm:pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={t('search.title')} onKeyDown={onKeyDown} className="flex max-h-[75vh] w-full max-w-xl animate-pop-in flex-col overflow-hidden rounded-2xl surface-overlay">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} className="shrink-0 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={100}
            role="combobox"
            aria-expanded="true"
            aria-controls="global-search-list"
            aria-activedescendant={rows[active] ? `search-opt-${active}` : undefined}
            aria-label={t('search.title')}
            placeholder={t('search.placeholder')}
            autoComplete="off"
            className="h-14 min-w-0 flex-1 bg-transparent text-base placeholder:text-muted focus:outline-none focus-visible:!outline-none"
          />
          <kbd className="hidden shrink-0 rounded-md border border-line bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-muted sm:block">Esc</kbd>
        </div>

        <div ref={listRef} id="global-search-list" role="listbox" aria-label={t('search.results')} className="min-h-0 flex-1 overflow-y-auto p-2">
          {query.trim() && rows.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted"><BookOpen size={24} aria-hidden="true" />{t('search.empty', { query: query.trim() })}</div>
          )}
          {groups.map((g) => {
            const GroupIcon = GROUP_ICONS[g.id];
            return (
              <div key={g.id} role="group" aria-label={g.id === 'pages' ? t('search.pages') : t(`nav.${g.id}`)} className="mb-1">
                <p className="flex items-center gap-1.5 px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted">
                  <GroupIcon size={12} aria-hidden="true" />{g.id === 'pages' ? t('search.pages') : t(`nav.${g.id}`)}
                </p>
                {g.items.map((row) => {
                  flat += 1;
                  const i = flat;
                  const Icon = row.icon || TYPE_ICONS[row.type];
                  const selected = i === active;
                  return (
                    <div key={row.id} id={`search-opt-${i}`} data-index={i} role="option" aria-selected={selected} onMouseMove={() => setActive(i)} onClick={() => go(row)}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${selected ? 'row-active' : ''}`}>
                      <Icon size={16} className="shrink-0" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{row.title}</p>
                        {row.subtitle && <p className="truncate text-xs text-muted">{row.subtitle}</p>}
                      </div>
                      {row.type !== 'page' && <span className="hidden shrink-0 rounded-md bg-subtle px-1.5 py-0.5 text-[11px] text-muted sm:block">{t(`search.types.${row.type}`)}</span>}
                      {selected && <CornerDownLeft size={14} className="shrink-0" aria-hidden="true" />}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div className="hidden items-center gap-4 border-t border-line px-4 py-2 text-xs text-muted sm:flex">
          <span><kbd className="font-semibold">↑↓</kbd> {t('search.hintNavigate')}</span>
          <span><kbd className="font-semibold">Enter</kbd> {t('search.hintOpen')}</span>
          <span><kbd className="font-semibold">Esc</kbd> {t('search.hintClose')}</span>
        </div>
      </div>
    </div>
  );
}

import { useCommand } from '../../../utils/commands';
import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatMonthYear, formatShortDate, addDaysISO, todayISO } from '../../../utils/date';
import { CATEGORIES, CATEGORY_BY_ID, FALLBACK_CATEGORY } from '../financeDefaults';
import {
  availableMonths, buildCsv, currentMonthKey, downloadCsv, filterTransactions, sortTransactions,
} from '../financeUtils';
import TransactionModal from './TransactionModal';
import QuickAdd from './QuickAdd';

const selectClass = 'h-10 min-w-0 rounded-xl border border-line bg-card px-3 text-sm text-ink focus:border-brand';

export default function TransactionsTab({ transactions, setTransactions, currency, money, rates }) {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState(() => ({ month: currentMonthKey(), type: 'all', category: 'all', q: '' }));
  const [modal, setModal] = useState(null); // { tx } — tx === null → создание
  useCommand('new', () => setModal({ tx: null }));

  const months = useMemo(() => availableMonths(transactions), [transactions]);
  const filtered = useMemo(() => sortTransactions(filterTransactions(transactions, filters)), [transactions, filters]);
  const filtersActive = filters.type !== 'all' || filters.category !== 'all' || filters.q.trim() !== '';

  const totals = useMemo(() => {
    const income = filtered.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0);
    const expense = filtered.filter((x) => x.type === 'expense').reduce((s, x) => s + x.amount, 0);
    return { income, expense, net: income - expense };
  }, [filtered]);

  const groups = useMemo(() => {
    const map = new Map();
    filtered.forEach((x) => map.set(x.date, [...(map.get(x.date) || []), x]));
    return [...map.entries()];
  }, [filtered]);

  const dayLabel = (date) => {
    if (date === todayISO()) return t('finance.transactions.today');
    if (date === addDaysISO(-1)) return t('finance.transactions.yesterday');
    return formatShortDate(date);
  };

  const save = (tx) => {
    setTransactions((prev) => (prev.some((x) => x.id === tx.id) ? prev.map((x) => (x.id === tx.id ? tx : x)) : [...prev, tx]));
    setModal(null);
  };
  const remove = (id) => {
    setTransactions((prev) => prev.filter((x) => x.id !== id));
    setModal(null);
  };

  const exportCsv = () => {
    const lang = i18n.resolvedLanguage;
    const csv = buildCsv(filtered, {
      headers: [t('finance.csv.date'), t('finance.csv.type'), t('finance.csv.category'), t('finance.csv.amount'), t('finance.csv.currency'), t('finance.csv.note')],
      typeLabel: (type) => t(`finance.types.${type}`),
      categoryLabel: (id) => t(`finance.categories.${id}`),
      currency,
      delimiter: lang === 'en' ? ',' : ';', // Excel в русской/казахской локали ждёт «;»
    });
    downloadCsv(`studentos-transactions-${todayISO()}.csv`, csv);
  };

  return (
    <div className="space-y-4">
      <section className="card p-4">
        <h3 className="mb-2 text-sm font-semibold">{t('finance.quick.title')}</h3>
        <QuickAdd currency={currency} onAdd={(tx) => setTransactions((prev) => [...prev, tx])} />
      </section>

      {/* Фильтры */}
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-0 lg:min-w-[220px] lg:flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            placeholder={t('finance.transactions.searchPlaceholder')}
            aria-label={t('finance.transactions.searchPlaceholder')}
            className="h-10 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-brand"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-3 lg:flex">
          <select value={filters.month} onChange={(e) => setFilters((f) => ({ ...f, month: e.target.value }))} aria-label={t('finance.transactions.monthFilter')} className={selectClass}>
            <option value="all">{t('finance.transactions.allMonths')}</option>
            {months.map((m) => (
              <option key={m} value={m}>{formatMonthYear(m)}</option>
            ))}
          </select>
          <select value={filters.type} onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value, category: 'all' }))} aria-label={t('finance.transactions.typeFilter')} className={selectClass}>
            <option value="all">{t('finance.transactions.allTypes')}</option>
            <option value="income">{t('finance.types.income')}</option>
            <option value="expense">{t('finance.types.expense')}</option>
          </select>
          <select value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))} aria-label={t('finance.transactions.categoryFilter')} className={selectClass}>
            <option value="all">{t('finance.transactions.allCategories')}</option>
            {['expense', 'income']
              .filter((type) => filters.type === 'all' || filters.type === type)
              .map((type) => (
                <optgroup key={type} label={t(`finance.types.${type}`)}>
                  {CATEGORIES.filter((c) => c.type === type).map((c) => (
                    <option key={c.id} value={c.id}>{t(`finance.categories.${c.id}`)}</option>
                  ))}
                </optgroup>
              ))}
          </select>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:flex">
          <button type="button" onClick={() => setModal({ tx: null })} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">
            <Plus size={18} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{t('finance.transactions.add')}</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            title={t('finance.transactions.exportHint')}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium text-muted transition hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{t('finance.transactions.export')}</span>
          </button>
        </div>
      </div>

      {/* Итоги по выборке */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { key: 'income', value: totals.income, cls: 'text-emerald-600 dark:text-emerald-400' },
          { key: 'expense', value: -totals.expense, cls: 'text-rose-600 dark:text-rose-400' },
          { key: 'net', value: totals.net, cls: totals.net < 0 ? 'text-rose-600 dark:text-rose-400' : '' },
        ].map(({ key, value, cls }) => (
          <div key={key} className="card min-w-0 p-3">
            <p className="truncate text-xs text-muted">{t(`finance.transactions.total.${key}`)}</p>
            <p className={`mt-1 break-words text-sm font-bold tabular-nums sm:text-lg ${cls}`}>
              {money(value, { sign: key !== 'net' || value > 0 })}
            </p>
          </div>
        ))}
      </div>

      {/* Список */}
      {filtered.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-4 py-10 text-center">
          <SearchX size={28} className="text-muted" aria-hidden="true" />
          <p className="text-sm text-muted">{filtersActive || transactions.length > 0 ? t('finance.transactions.noResults') : t('finance.transactions.empty')}</p>
          {filtersActive && (
            <button type="button" onClick={() => setFilters((f) => ({ ...f, type: 'all', category: 'all', q: '' }))} className="text-sm font-medium text-brand hover:underline">
              {t('finance.transactions.resetFilters')}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map(([date, items]) => (
            <section key={date} aria-label={dayLabel(date)}>
              <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-muted">{dayLabel(date)}</h3>
              <ul className="card divide-y divide-line overflow-hidden">
                {items.map((tx) => {
                  const cat = CATEGORY_BY_ID[tx.category] || FALLBACK_CATEGORY;
                  const Icon = cat.icon;
                  const income = tx.type === 'income';
                  return (
                    <li key={tx.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${cat.color}22`, color: cat.color }}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{t(`finance.categories.${tx.category}`, { defaultValue: t('finance.categories.otherExpense') })}</p>
                        {tx.note && <p className="break-words text-xs text-muted">{tx.note}</p>}
                      </div>
                      <p className={`shrink-0 text-sm font-semibold tabular-nums sm:text-base ${income ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                        {money(income ? tx.amount : -tx.amount, { sign: income })}
                      </p>
                      <button
                        type="button"
                        onClick={() => setModal({ tx })}
                        aria-label={t('study.common.edit')}
                        title={t('study.common.edit')}
                        className="shrink-0 rounded-lg p-1.5 text-muted transition hover:bg-subtle hover:text-ink"
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {modal && (
        <TransactionModal
          key={modal.tx?.id ?? 'new'}
          tx={modal.tx}
          currency={currency}
          rates={rates}
          onSave={save}
          onDelete={remove}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

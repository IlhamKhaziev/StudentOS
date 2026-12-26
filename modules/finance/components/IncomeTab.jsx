import { useState } from 'react';
import { Banknote, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { daysUntil, formatShortDate, todayISO } from '../../../utils/date';
import { uid } from '../../../utils/id';
import { parseNum } from '../../../utils/number';
import { CATEGORIES } from '../financeDefaults';
import { SYMBOLS } from '../financeUtils';
import { expectedIncome, incomePerMonth, nextIncomeDate } from '../recurring';
import { fieldClass, labelClass } from './TransactionModal';

const primary = 'rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900';
const secondary = 'rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink';
const INCOME_CATEGORIES = CATEGORIES.filter((c) => c.type === 'income');

function IncomeModal({ income, currency, onSave, onDelete, onClose }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => ({
    name: income?.name ?? '', category: income?.category ?? 'scholarship', amount: income ? String(income.amount) : '',
    period: income?.period ?? 'monthly', nextDate: income?.nextDate ?? todayISO(),
  }));
  const [error, setError] = useState(false);
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    const amount = parseNum(form.amount);
    if (!(amount > 0) || !form.nextDate) return setError(true);
    return onSave({
      id: income?.id ?? uid(),
      name: form.name.trim() || t(`finance.categories.${form.category}`),
      category: form.category,
      amount: Math.round(amount * 100) / 100,
      period: form.period,
      nextDate: form.nextDate,
      anchorDay: income && income.nextDate === form.nextDate ? income.anchorDay : Number(form.nextDate.slice(8)),
    });
  };

  return (
    <Modal title={t(income ? 'finance.income.editTitle' : 'finance.income.createTitle')} onClose={onClose} onSubmit={submit} maxWidth="max-w-md"
      footer={
        <>
          {income && <button type="button" onClick={() => onDelete(income.id)} className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 dark:text-red-400"><Trash2 size={16} aria-hidden="true" />{t('finance.common.delete')}</button>}
          <div className="ml-auto flex gap-2"><button type="button" onClick={onClose} className={secondary}>{t('study.common.cancel')}</button><button type="submit" className={primary}>{t('study.common.save')}</button></div>
        </>
      }>
      <div>
        <label htmlFor="inc-category" className={labelClass}>{t('finance.txModal.category')}</label>
        <select id="inc-category" value={form.category} onChange={(e) => update({ category: e.target.value })} className={fieldClass}>
          {INCOME_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{t(`finance.categories.${c.id}`)}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="inc-name" className={labelClass}>{t('finance.income.name')}</label>
        <input id="inc-name" maxLength={80} value={form.name} onChange={(e) => update({ name: e.target.value })} placeholder={t(`finance.categories.${form.category}`)} className={fieldClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="inc-amount" className={labelClass}>{t('finance.txModal.amount')} ({SYMBOLS[currency]})</label>
          <input id="inc-amount" type="number" inputMode="decimal" min="0" step="any" value={form.amount} onChange={(e) => update({ amount: e.target.value })} className={`${fieldClass} tabular-nums`} />
        </div>
        <div>
          <label htmlFor="inc-period" className={labelClass}>{t('finance.subscriptions.period')}</label>
          <select id="inc-period" value={form.period} onChange={(e) => update({ period: e.target.value })} className={fieldClass}>
            <option value="weekly">{t('finance.income.weekly')}</option>
            <option value="monthly">{t('finance.subscriptions.monthly')}</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="inc-date" className={labelClass}>{t('finance.income.nextDate')}</label>
        <input id="inc-date" type="date" value={form.nextDate} onChange={(e) => update({ nextDate: e.target.value })} className={fieldClass} />
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t('finance.income.invalid')}</p>}
    </Modal>
  );
}

export default function IncomeTab({ incomes, setIncomes, setTransactions, includeIncome, onSettings, currency, money }) {
  const { t } = useTranslation();
  const [modal, setModal] = useState(null);
  const sorted = [...incomes].sort((a, b) => a.nextDate.localeCompare(b.nextDate));

  const save = (income) => {
    setIncomes((prev) => (prev.some((x) => x.id === income.id) ? prev.map((x) => (x.id === income.id ? income : x)) : [...prev, income]));
    setModal(null);
  };
  const remove = (id) => {
    setIncomes((prev) => prev.filter((x) => x.id !== id));
    setModal(null);
  };
  const receive = (income) => {
    setTransactions((prev) => [...prev, { id: uid(), type: 'income', category: income.category, amount: income.amount, date: todayISO(), note: income.name }]);
    setIncomes((prev) => prev.map((x) => (x.id === income.id ? { ...x, nextDate: nextIncomeDate(x) } : x)));
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card p-4"><p className="text-xs text-muted">{t('finance.income.perMonth')}</p><p className="mt-1 text-xl font-bold tabular-nums">{money(incomePerMonth(incomes))}</p></div>
        <div className="card p-4"><p className="text-xs text-muted">{t('finance.income.expected')}</p><p className="mt-1 text-xl font-bold tabular-nums" data-testid="income-expected">{money(expectedIncome(incomes))}</p></div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input type="checkbox" checked={includeIncome} onChange={(e) => onSettings({ includeIncome: e.target.checked })} className="mt-0.5 h-4 w-4 accent-brand" data-testid="include-income" />
          <span>{t('finance.income.include')}<span className="block text-xs text-muted">{t('finance.income.includeHint')}</span></span>
        </label>
        <button type="button" onClick={() => setModal({ income: null })} className={`${primary} inline-flex items-center gap-2`} data-testid="income-add"><Plus size={16} aria-hidden="true" />{t('finance.income.add')}</button>
      </div>

      {sorted.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-4 py-12 text-center"><Banknote size={32} className="text-muted" aria-hidden="true" /><p className="text-sm text-muted">{t('finance.income.empty')}</p></div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {sorted.map((income) => {
            const days = daysUntil(income.nextDate);
            return (
              <li key={income.id} className="card flex flex-col gap-3 p-4" data-testid="income-row">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold">{income.name}</h3>
                    <p className="text-xs text-muted">{t(`finance.categories.${income.category}`)} · {t(income.period === 'weekly' ? 'finance.income.weekly' : 'finance.subscriptions.monthly')}</p>
                  </div>
                  <p className="shrink-0 font-bold tabular-nums text-emerald-600 dark:text-emerald-400">+{money(income.amount)}</p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={`text-xs ${days <= 0 ? 'font-medium text-amber-700 dark:text-amber-300' : 'text-muted'}`}>
                    {formatShortDate(income.nextDate)} · {days < 0 ? t('finance.income.late', { value: -days }) : days === 0 ? t('finance.subscriptions.today') : t('finance.subscriptions.inDays', { value: days })}
                  </p>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => receive(income)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium hover:border-brand hover:text-brand" data-testid="income-receive"><Check size={14} aria-hidden="true" />{t('finance.income.receive')}</button>
                    <button type="button" onClick={() => setModal({ income })} aria-label={t('study.common.edit')} title={t('study.common.edit')} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink"><Pencil size={15} aria-hidden="true" /></button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {modal && <IncomeModal income={modal.income} currency={currency} onSave={save} onDelete={remove} onClose={() => setModal(null)} />}
    </div>
  );
}

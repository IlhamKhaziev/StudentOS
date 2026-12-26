import { useMemo, useState } from 'react';
import { BellRing, CalendarClock, Check, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { daysUntil, formatShortDate, todayISO } from '../../../utils/date';
import { uid } from '../../../utils/id';
import { parseNum } from '../../../utils/number';
import { SYMBOLS, advanceDate, monthlyEquivalent, round2 } from '../financeUtils';
import { fieldClass, labelClass } from './TransactionModal';
import PaymentHistory from './PaymentHistory';

const DUE_SOON_DAYS = 3;

function SubscriptionModal({ sub, currency, onSave, onDelete, onClose }) {
  const { t } = useTranslation();
  const isEdit = Boolean(sub);
  const [form, setForm] = useState(() => ({
    name: sub?.name ?? '',
    amount: sub ? String(sub.amount) : '',
    period: sub?.period ?? 'monthly',
    nextDate: sub?.nextDate ?? todayISO(),
  }));
  const [errors, setErrors] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    const amount = parseNum(form.amount);
    const next = { name: !form.name.trim(), amount: amount === null || amount <= 0, date: !form.nextDate };
    setErrors(next);
    if (next.name || next.amount || next.date) return;
    onSave({ ...(sub || {}), id: sub?.id ?? uid(), name: form.name.trim(), amount: round2(amount), period: form.period, nextDate: form.nextDate });
  };

  return (
    <Modal
      title={isEdit ? t('finance.subscriptions.editTitle') : t('finance.subscriptions.createTitle')}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <div>
            {isEdit &&
              (confirmDelete ? (
                <button type="button" onClick={() => onDelete(sub.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700">
                  <Trash2 size={16} aria-hidden="true" />{t('finance.common.confirmDelete')}
                </button>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">
                  <Trash2 size={16} aria-hidden="true" />{t('finance.common.delete')}
                </button>
              ))}
          </div>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink">{t('study.common.cancel')}</button>
            <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">{t('study.common.save')}</button>
          </div>
        </>
      }
    >
      <div>
        <label htmlFor="sub-name" className={labelClass}>{t('finance.subscriptions.name')}</label>
        <input id="sub-name" value={form.name} maxLength={80} onChange={(e) => update({ name: e.target.value })} placeholder={t('finance.subscriptions.namePlaceholder')} aria-invalid={errors.name} className={`${fieldClass} ${errors.name ? 'border-red-500' : ''}`} />
        {errors.name && <p className="mt-1 text-xs text-red-500">{t('finance.subscriptions.nameError')}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="sub-amount" className={labelClass}>{t('finance.txModal.amount')}</label>
          <div className="relative">
            <input id="sub-amount" type="number" inputMode="decimal" min="0" step="any" value={form.amount} onChange={(e) => update({ amount: e.target.value })} aria-invalid={errors.amount} className={`${fieldClass} pr-9 tabular-nums ${errors.amount ? 'border-red-500' : ''}`} />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true">{SYMBOLS[currency]}</span>
          </div>
          {errors.amount && <p className="mt-1 text-xs text-red-500">{t('finance.txModal.amountError')}</p>}
        </div>
        <div>
          <label htmlFor="sub-period" className={labelClass}>{t('finance.subscriptions.period')}</label>
          <select id="sub-period" value={form.period} onChange={(e) => update({ period: e.target.value })} className={fieldClass}>
            <option value="monthly">{t('finance.subscriptions.monthly')}</option>
            <option value="yearly">{t('finance.subscriptions.yearly')}</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="sub-next" className={labelClass}>{t('finance.subscriptions.nextDate')}</label>
        <input id="sub-next" type="date" value={form.nextDate} onChange={(e) => update({ nextDate: e.target.value })} aria-invalid={errors.date} className={`${fieldClass} ${errors.date ? 'border-red-500' : ''}`} />
      </div>
    </Modal>
  );
}

export default function SubscriptionsTab({ subscriptions, setSubscriptions, transactions, setTransactions, payments, setPayments, currency, money }) {
  const { t } = useTranslation();
  const [modal, setModal] = useState(null); // { sub }

  const sorted = useMemo(() => [...subscriptions].sort((a, b) => (a.nextDate < b.nextDate ? -1 : a.nextDate > b.nextDate ? 1 : 0)), [subscriptions]);
  const monthlyTotal = subscriptions.reduce((s, x) => s + monthlyEquivalent(x), 0);
  const dueSoon = subscriptions.filter((x) => daysUntil(x.nextDate) <= DUE_SOON_DAYS).length;

  const save = (sub) => {
    setSubscriptions((prev) => (prev.some((x) => x.id === sub.id) ? prev.map((x) => (x.id === sub.id ? sub : x)) : [...prev, sub]));
    setModal(null);
  };
  const remove = (id) => {
    setSubscriptions((prev) => prev.filter((x) => x.id !== id));
    setModal(null);
  };

  // «Оплачено»: создаём расход и переносим дату следующего списания.
  const markPaid = (sub) => {
    const txId = uid();
    setPayments((prev) => [...prev, { id: uid(), subId: sub.id, name: sub.name, amount: sub.amount, date: todayISO(), txId }]);
    setTransactions((prev) => [
      ...prev,
      { id: txId, type: 'expense', category: 'subscriptions', amount: sub.amount, date: todayISO(), note: t('finance.subscriptions.paidNote', { name: sub.name }) },
    ]);
    setSubscriptions((prev) => prev.map((x) => (x.id === sub.id ? { ...x, nextDate: advanceDate(x.nextDate, x.period) } : x)));
  };

  const whenLabel = (days) => {
    if (days < 0) return t('finance.subscriptions.overdue', { value: Math.abs(days) });
    if (days === 0) return t('finance.subscriptions.today');
    if (days === 1) return t('finance.subscriptions.tomorrow');
    return t('finance.subscriptions.inDays', { value: days });
  };

  const stats = [
    { key: 'monthlyTotal', value: money(monthlyTotal) },
    { key: 'yearlyTotal', value: money(monthlyTotal * 12) },
    { key: 'count', value: subscriptions.length },
    { key: 'dueSoon', value: dueSoon, warn: dueSoon > 0 },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ key, value, warn }) => (
          <div key={key} className={`card min-w-0 p-4 ${warn ? 'border-amber-300 dark:border-amber-500/40' : ''}`}>
            <p className="truncate text-xs text-muted">{t(`finance.subscriptions.stats.${key}`)}</p>
            <p className={`mt-1 break-words text-lg font-bold tabular-nums sm:text-xl ${warn ? 'text-amber-600 dark:text-amber-400' : ''}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button type="button" onClick={() => setModal({ sub: null })} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">
          <Plus size={18} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{t('finance.subscriptions.add')}</span>
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 px-4 py-12 text-center">
          <Repeat size={32} className="text-muted" aria-hidden="true" />
          <p className="text-sm text-muted">{t('finance.subscriptions.empty')}</p>
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {sorted.map((sub) => {
            const days = daysUntil(sub.nextDate);
            const overdue = days < 0;
            const soon = days <= DUE_SOON_DAYS;
            return (
              <li
                key={sub.id}
                className={`card flex flex-col gap-3 p-4 ${
                  overdue ? 'border-red-300 bg-red-50/60 dark:border-red-500/40 dark:bg-red-500/10' : soon ? 'border-amber-300 bg-amber-50/60 dark:border-amber-500/40 dark:bg-amber-500/10' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${soon ? 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300' : 'bg-brand-soft text-brand'}`}>
                    {soon ? <BellRing size={18} aria-hidden="true" /> : <Repeat size={18} aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words font-semibold leading-snug">{sub.name}</h3>
                    <p className="text-xs text-muted">{t(`finance.subscriptions.${sub.period}`)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-base font-bold tabular-nums">{money(sub.amount)}</p>
                    <p className="text-[11px] text-muted">{t(sub.period === 'yearly' ? 'finance.subscriptions.perYear' : 'finance.subscriptions.perMonth')}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={`flex min-w-0 items-center gap-1.5 text-xs ${overdue ? 'font-medium text-red-600 dark:text-red-400' : soon ? 'font-medium text-amber-700 dark:text-amber-300' : 'text-muted'}`}>
                    <CalendarClock size={13} className="shrink-0" aria-hidden="true" />
                    <span className="min-w-0 break-words">
                      {t('finance.subscriptions.nextCharge')}: {formatShortDate(sub.nextDate)} · {whenLabel(days)}
                    </span>
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => markPaid(sub)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-brand hover:text-brand">
                      <Check size={14} aria-hidden="true" />
                      {t('finance.subscriptions.markPaid')}
                    </button>
                    <button type="button" onClick={() => setModal({ sub })} aria-label={t('study.common.edit')} title={t('study.common.edit')} className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink">
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <PaymentHistory payments={payments} setPayments={setPayments} transactions={transactions} setTransactions={setTransactions} subscriptions={subscriptions} money={money} />

      {modal && <SubscriptionModal key={modal.sub?.id ?? 'new'} sub={modal.sub} currency={currency} onSave={save} onDelete={remove} onClose={() => setModal(null)} />}
    </div>
  );
}

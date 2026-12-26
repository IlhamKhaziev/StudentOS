import { useState } from 'react';
import { History, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { formatShortDate, todayISO } from '../../../utils/date';
import { uid } from '../../../utils/id';
import { parseNum } from '../../../utils/number';
import { PERIODS, inRange, paymentHistory, periodRange } from '../recurring';
import { fieldClass, labelClass } from './TransactionModal';

const primary = 'rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900';
const secondary = 'rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink';

function AddPaymentModal({ subscriptions, onSave, onClose }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({ name: subscriptions[0]?.name ?? '', amount: subscriptions[0] ? String(subscriptions[0].amount) : '', date: todayISO(), expense: false });
  const [error, setError] = useState(false);
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    const amount = parseNum(form.amount);
    const today = todayISO();
    if (!form.name.trim() || !(amount > 0) || !form.date || form.date > today) return setError(true);
    return onSave({ name: form.name.trim(), amount: Math.round(amount * 100) / 100, date: form.date, expense: form.expense });
  };
  const onName = (name) => {
    const sub = subscriptions.find((s) => s.name === name);
    update(sub ? { name, amount: String(sub.amount) } : { name });
  };

  return (
    <Modal title={t('finance.history.addTitle')} onClose={onClose} onSubmit={submit} maxWidth="max-w-md"
      footer={<div className="ml-auto flex gap-2"><button type="button" onClick={onClose} className={secondary}>{t('study.common.cancel')}</button><button type="submit" className={primary}>{t('study.common.save')}</button></div>}>
      <div>
        <label htmlFor="pay-name" className={labelClass}>{t('finance.subscriptions.name')}</label>
        <input id="pay-name" list="pay-subs" maxLength={80} value={form.name} onChange={(e) => onName(e.target.value)} className={fieldClass} />
        <datalist id="pay-subs">{subscriptions.map((s) => <option key={s.id} value={s.name} />)}</datalist>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pay-amount" className={labelClass}>{t('finance.txModal.amount')}</label>
          <input id="pay-amount" type="number" inputMode="decimal" min="0" step="any" value={form.amount} onChange={(e) => update({ amount: e.target.value })} className={`${fieldClass} tabular-nums`} />
        </div>
        <div>
          <label htmlFor="pay-date" className={labelClass}>{t('finance.txModal.date')}</label>
          <input id="pay-date" type="date" max={todayISO()} value={form.date} onChange={(e) => update({ date: e.target.value })} className={fieldClass} />
        </div>
      </div>
      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <input type="checkbox" checked={form.expense} onChange={(e) => update({ expense: e.target.checked })} className="mt-0.5 h-4 w-4 accent-brand" />
        <span>{t('finance.history.alsoExpense')}</span>
      </label>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t('finance.history.invalid')}</p>}
    </Modal>
  );
}

export default function PaymentHistory({ payments, setPayments, transactions, setTransactions, subscriptions, money }) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState('month');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState(null); // id записи

  const range = periodRange(period, custom);
  const rows = paymentHistory(payments, transactions).filter((p) => inRange(p.date, range));
  const total = rows.reduce((s, p) => s + p.amount, 0);

  const add = ({ name, amount, date, expense }) => {
    const txId = expense ? uid() : '';
    if (expense) setTransactions((prev) => [...prev, { id: txId, type: 'expense', category: 'subscriptions', amount, date, note: t('finance.subscriptions.paidNote', { name }) }]);
    setPayments((prev) => [...prev, { id: uid(), name, amount, date, txId }]);
    setAdding(false);
  };
  // Удаляем запись вместе со связанным расходом: иначе расход снова появился бы в истории из операций.
  const remove = (row) => {
    setPayments((prev) => prev.filter((p) => p.id !== row.id));
    if (row.txId) setTransactions((prev) => prev.filter((x) => x.id !== row.txId));
    setConfirm(null);
  };

  return (
    <section className="card p-4 sm:p-5" aria-labelledby="pay-history">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="pay-history" className="flex items-center gap-2 font-semibold"><History size={18} className="text-brand" aria-hidden="true" />{t('finance.history.title')}</h3>
        <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-sm font-medium hover:border-brand" data-testid="pay-add">
          <Plus size={15} aria-hidden="true" />{t('finance.history.add')}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label={t('finance.history.period')} className="h-10 rounded-xl border border-line bg-card px-3 text-sm" data-testid="pay-period">
          {PERIODS.map((p) => <option key={p} value={p}>{t(`finance.history.periods.${p}`)}</option>)}
        </select>
        {period === 'custom' && ['from', 'to'].map((k) => (
          <label key={k} className="flex items-center gap-1.5 text-xs text-muted">{t(`finance.history.${k}`)}
            <input type="date" value={custom[k]} onChange={(e) => setCustom((c) => ({ ...c, [k]: e.target.value }))} className="h-10 rounded-xl border border-line bg-app px-2 text-sm text-ink" data-testid={`pay-${k}`} />
          </label>
        ))}
        <p className="ml-auto text-sm"><span className="text-muted">{t('finance.history.total', { value: rows.length })} </span><span className="font-bold tabular-nums" data-testid="pay-total">{money(total)}</span></p>
      </div>

      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{t('finance.history.empty')}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5" data-testid="pay-row">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">{row.name || t('finance.categories.subscriptions')}</p>
                <p className="text-xs text-muted">{formatShortDate(row.date)} {row.date.slice(0, 4)}{row.fromOperations ? ` · ${t('finance.history.fromOperations')}` : ''}</p>
              </div>
              <span className="text-sm font-semibold tabular-nums">{money(row.amount)}</span>
              {!row.fromOperations && (confirm === row.id ? (
                <div className="flex w-full flex-wrap justify-end gap-2 text-xs">
                  <button type="button" onClick={() => remove(row)} className="rounded-lg bg-red-600 px-2 py-1 text-white">{t(row.txId ? 'finance.history.removeBoth' : 'finance.common.delete')}</button>
                  <button type="button" onClick={() => setConfirm(null)} className="px-2 py-1 text-muted">{t('study.common.cancel')}</button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirm(row.id)} aria-label={t('finance.common.delete')} title={t('finance.common.delete')} className="rounded-lg p-1.5 text-muted hover:text-red-600"><Trash2 size={15} aria-hidden="true" /></button>
              ))}
            </li>
          ))}
        </ul>
      )}
      {adding && <AddPaymentModal subscriptions={subscriptions} onSave={add} onClose={() => setAdding(false)} />}
    </section>
  );
}

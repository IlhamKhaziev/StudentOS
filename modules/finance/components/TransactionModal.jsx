import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { todayISO } from '../../../utils/date';
import { uid } from '../../../utils/id';
import { parseNum } from '../../../utils/number';
import { CATEGORIES, CURRENCIES } from '../financeDefaults';
import { SYMBOLS, formatMoney, round2 } from '../financeUtils';

export const fieldClass =
  'w-full rounded-xl border border-line bg-app px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-brand';
export const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted';

export default function TransactionModal({ tx, currency, rates, onSave, onDelete, onClose }) {
  const { t, i18n } = useTranslation();
  const [inputCurrency, setInputCurrency] = useState(currency);
  const isEdit = Boolean(tx);
  const [form, setForm] = useState(() => ({
    type: tx?.type ?? 'expense',
    amount: tx ? String(tx.amount) : '',
    category: tx?.category ?? 'food',
    date: tx?.date ?? todayISO(),
    note: tx?.note ?? '',
  }));
  const [error, setError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const categories = CATEGORIES.filter((c) => c.type === form.type);

  const changeType = (type) => {
    if (type === form.type) return;
    update({ type, category: CATEGORIES.find((c) => c.type === type).id });
  };

  const submit = (e) => {
    e.preventDefault();
    const amount = parseNum(form.amount);
    if (amount === null || amount <= 0 || amount > 1e12) {
      setError(true);
      return;
    }
    const today = todayISO();
    // Храним сумму в основной валюте; исходную — рядом, для справки.
    const foreign = inputCurrency !== currency && rates;
    const base = round2(foreign ? rates.convert(amount, inputCurrency, currency) : amount);
    const keepOriginal = tx?.original && base === tx.amount;
    const { original, ...rest } = tx || {};
    onSave({
      ...rest,
      ...(keepOriginal ? { original } : {}),
      ...(foreign ? { original: { amount: round2(amount), currency: inputCurrency } } : {}),
      id: tx?.id ?? uid(),
      type: form.type,
      amount: base,
      category: form.category,
      date: !form.date || form.date > today ? today : form.date,
      note: form.note.trim(),
    });
  };

  return (
    <Modal
      title={isEdit ? t('finance.txModal.editTitle') : t('finance.txModal.createTitle')}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <div>
            {isEdit &&
              (confirmDelete ? (
                <button type="button" onClick={() => onDelete(tx.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700">
                  <Trash2 size={16} aria-hidden="true" />
                  {t('finance.common.confirmDelete')}
                </button>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">
                  <Trash2 size={16} aria-hidden="true" />
                  {t('finance.common.delete')}
                </button>
              ))}
          </div>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink">
              {t('study.common.cancel')}
            </button>
            <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">
              {t('study.common.save')}
            </button>
          </div>
        </>
      }
    >
      {/* Тип */}
      <div role="radiogroup" aria-label={t('finance.txModal.type')} className="grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1">
        {['expense', 'income'].map((type) => (
          <label key={type} className="min-w-0">
            <input type="radio" name="tx-type" value={type} checked={form.type === type} onChange={() => changeType(type)} className="peer sr-only" />
            <span
              className={`block cursor-pointer truncate rounded-lg px-3 py-2 text-center text-sm font-medium transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${
                form.type === type
                  ? type === 'income'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t(`finance.types.${type}`)}
            </span>
          </label>
        ))}
      </div>

      <div>
        <label htmlFor="tx-amount" className={labelClass}>{t('finance.txModal.amount')}</label>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
          <input
            id="tx-amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={form.amount}
            onChange={(e) => {
              update({ amount: e.target.value });
              if (error) setError(false);
            }}
            placeholder="0"
            aria-invalid={error}
            className={`${fieldClass} pr-9 text-lg font-semibold tabular-nums ${error ? 'border-red-500' : ''}`}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true">
            {SYMBOLS[inputCurrency]}
          </span>
          </div>
          {rates && (
            <select value={inputCurrency} onChange={(e) => setInputCurrency(e.target.value)} aria-label={t('finance.fx.inputCurrency')} className="rounded-xl border border-line bg-app px-2 text-sm" data-testid="tx-currency">
              {CURRENCIES.map(({ code }) => <option key={code} value={code}>{code}</option>)}
            </select>
          )}
        </div>
        {inputCurrency !== currency && rates && parseNum(form.amount) > 0 && (
          <p className="mt-1 text-xs text-muted" data-testid="tx-converted">
            ≈ {formatMoney(round2(rates.convert(parseNum(form.amount), inputCurrency, currency)), currency, i18n.resolvedLanguage)} · {t(rates.today.source === 'network' ? 'finance.fx.byNetwork' : 'finance.fx.byEstimate')}
          </p>
        )}
        {tx?.original && <p className="mt-1 text-xs text-muted">{t('finance.fx.original', { value: formatMoney(tx.original.amount, tx.original.currency, i18n.resolvedLanguage) })}</p>}
        {error && <p className="mt-1 text-xs text-red-500">{t('finance.txModal.amountError')}</p>}
      </div>

      <fieldset>
        <legend className={labelClass}>{t('finance.txModal.category')}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {categories.map(({ id, icon: Icon, color }) => (
            <label key={id} className="min-w-0">
              <input type="radio" name="tx-category" value={id} checked={form.category === id} onChange={() => update({ category: id })} className="peer sr-only" />
              <span className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-2.5 py-2 text-xs font-medium text-muted transition peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand-ink peer-focus-visible:ring-2 peer-focus-visible:ring-brand">
                <Icon size={16} className="shrink-0" style={{ color }} aria-hidden="true" />
                <span className="min-w-0 break-words leading-tight">{t(`finance.categories.${id}`)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tx-date" className={labelClass}>{t('finance.txModal.date')}</label>
          <input id="tx-date" type="date" max={todayISO()} value={form.date} onChange={(e) => update({ date: e.target.value })} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="tx-note" className={labelClass}>{t('finance.txModal.note')}</label>
          <input id="tx-note" value={form.note} maxLength={200} onChange={(e) => update({ note: e.target.value })} placeholder={t('finance.txModal.notePlaceholder')} className={fieldClass} />
        </div>
      </div>
    </Modal>
  );
}

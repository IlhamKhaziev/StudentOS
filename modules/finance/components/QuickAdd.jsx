import { useState } from 'react';
import { Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { todayISO } from '../../../utils/date';
import { uid } from '../../../utils/id';
import { parseNum } from '../../../utils/number';
import { CATEGORIES } from '../financeDefaults';
import { SYMBOLS } from '../financeUtils';

const QUICK = ['food', 'transport', 'study', 'entertainment', 'shopping', 'otherExpense'];

// Расход в два касания: сумма → категория → Enter. Дата всегда сегодня.
export default function QuickAdd({ onAdd, currency }) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('food');
  const [done, setDone] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const value = parseNum(amount);
    if (!(value > 0) || value > 1e12) return setDone('error');
    onAdd({ id: uid(), type: 'expense', category, amount: Math.round(value * 100) / 100, date: todayISO(), note: '' });
    setAmount('');
    return setDone('ok');
  };

  return (
    <form onSubmit={submit} noValidate data-testid="quick-add">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input type="number" inputMode="decimal" min="0" step="any" value={amount} onChange={(e) => { setAmount(e.target.value); setDone(''); }}
            placeholder={t('finance.quick.placeholder')} aria-label={t('finance.quick.placeholder')} data-testid="quick-amount"
            className="h-10 w-full rounded-xl border border-line bg-app pl-3 pr-8 text-sm tabular-nums focus:border-brand" />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true">{SYMBOLS[currency]}</span>
        </div>
        <button type="submit" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">
          <Zap size={15} aria-hidden="true" />{t('finance.quick.add')}
        </button>
      </div>
      <div role="radiogroup" aria-label={t('finance.txModal.category')} className="mt-2 flex flex-wrap gap-1.5">
        {CATEGORIES.filter((c) => QUICK.includes(c.id)).map(({ id, icon: Icon, color }) => (
          <button key={id} type="button" role="radio" aria-checked={category === id} onClick={() => setCategory(id)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${category === id ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line text-muted hover:text-ink'}`}>
            <Icon size={12} style={{ color }} aria-hidden="true" />{t(`finance.categories.${id}`)}
          </button>
        ))}
      </div>
      <p role="status" className={`mt-1 min-h-[1rem] text-xs ${done === 'error' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
        {done === 'ok' && t('finance.quick.added')}{done === 'error' && t('finance.txModal.amountError')}
      </p>
    </form>
  );
}

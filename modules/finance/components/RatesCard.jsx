import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ArrowLeftRight, Minus, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatShortDate } from '../../../utils/date';
import { parseNum } from '../../../utils/number';
import { CURRENCIES } from '../financeDefaults';
import { formatMoney } from '../financeUtils';
import { fieldClass, labelClass } from './TransactionModal';

const PAIRS = ['USD', 'EUR'];

export default function RatesCard({ rates, currency, viewCurrency, live, onSettings }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const [amount, setAmount] = useState('100');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState(currency);
  const value = parseNum(amount);
  const network = rates.today.source === 'network';
  const kzt = (q, code) => q.perUsd.KZT / q.perUsd[code];
  const num = (n, digits = 2) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
  const currencyOptions = CURRENCIES.map(({ code }) => <option key={code} value={code}>{code}</option>);

  return (
    <section className="card p-4 sm:p-5" aria-labelledby="fx-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id="fx-title" className="text-sm font-semibold">{t('finance.fx.title')}</h3>
          <p className="text-xs text-muted" data-testid="fx-source">
            {t(network ? 'finance.fx.network' : 'finance.fx.estimate', { date: formatShortDate(rates.today.date) })}
          </p>
        </div>
        <button type="button" onClick={rates.refresh} disabled={rates.loading || !live} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-medium hover:border-brand disabled:opacity-50">
          <RefreshCw size={14} className={rates.loading ? 'animate-spin' : ''} aria-hidden="true" />{t('finance.fx.refresh')}
        </button>
      </div>
      {rates.failed && <p role="status" className="mt-2 text-xs text-amber-700 dark:text-amber-300">{t('finance.fx.failed')}</p>}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {PAIRS.map((code) => {
          const rate = kzt(rates.today, code);
          const delta = rates.previous ? rate - kzt(rates.previous, code) : null;
          const flat = delta === null || Math.abs(delta) < 0.005;
          const Icon = flat ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
          return (
            <div key={code} className="rounded-xl bg-subtle p-3" data-testid={`fx-${code}`}>
              <p className="text-xs text-muted">1 {code}</p>
              <p className="text-lg font-bold tabular-nums">{num(rate)} ₸</p>
              <p className={`flex items-center gap-1 text-xs font-medium tabular-nums ${flat ? 'text-muted' : delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                <Icon size={13} className="shrink-0" aria-hidden="true" />
                {delta === null ? t('finance.fx.noDelta') : `${delta > 0 ? '▲ +' : delta < 0 ? '▼ −' : ''}${num(Math.abs(delta))} ₸ ${t('finance.fx.perDay')}`}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid items-end gap-2 sm:grid-cols-[1fr_auto_auto_auto_1fr]">
        <label className="min-w-0"><span className={labelClass}>{t('finance.fx.converter')}</span>
          <input type="number" inputMode="decimal" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${fieldClass} tabular-nums`} data-testid="fx-amount" />
        </label>
        <select aria-label={t('finance.fx.from')} value={from} onChange={(e) => setFrom(e.target.value)} className={fieldClass}>{currencyOptions}</select>
        <button type="button" onClick={() => { setFrom(to); setTo(from); }} aria-label={t('finance.fx.swap')} title={t('finance.fx.swap')} className="flex h-10 w-10 items-center justify-center justify-self-center rounded-xl border border-line text-muted hover:text-brand">
          <ArrowLeftRight size={16} aria-hidden="true" />
        </button>
        <select aria-label={t('finance.fx.to')} value={to} onChange={(e) => setTo(e.target.value)} className={fieldClass}>{currencyOptions}</select>
        <output className="min-w-0 break-words rounded-xl bg-subtle px-3 py-2 text-sm font-semibold tabular-nums" data-testid="fx-result">
          {value === null ? '—' : formatMoney(Math.round(rates.convert(value, from, to) * 100) / 100, to, lang)}
        </output>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-sm">
        <label className="flex items-center gap-2"><span className="text-muted">{t('finance.fx.viewIn')}</span>
          <select value={viewCurrency} onChange={(e) => onSettings({ viewCurrency: e.target.value })} className="h-9 rounded-xl border border-line bg-card px-2 text-sm" data-testid="fx-view">
            <option value="">{t('finance.fx.viewOff')}</option>
            {CURRENCIES.filter((c) => c.code !== currency).map(({ code }) => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={live} onChange={(e) => onSettings({ liveRates: e.target.checked })} className="h-4 w-4 accent-brand" />
          <span>{t('finance.fx.live')}</span>
        </label>
      </div>
    </section>
  );
}

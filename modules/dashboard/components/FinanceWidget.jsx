import { Target, Wallet, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import WidgetCard from './WidgetCard';
import QuickAdd from '../../finance/components/QuickAdd';
import { getStorage, setStorage } from '../../../utils/storage';
import { getDefaultTransactions } from '../../finance/financeDefaults';
import { useMoney } from '../../finance/hooks/useMoney';
import {
  computeBalance, computeSafeLimit, currentMonthKey, daysLeftInMonth, goalProgress, sumMonth, upcomingPayments,
} from '../../finance/financeUtils';

function Stat({ label, value, tone = '' }) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-subtle/60 px-2.5 py-2">
      <p className="eyebrow break-words leading-tight">{label}</p>
      <p className={`stat-num mt-1 break-words text-base leading-tight ${tone}`}>{value}</p>
    </div>
  );
}

export default function FinanceWidget({ transactions, goals, subscriptions, settings, onAdded }) {
  const { t } = useTranslation();
  const money = useMoney(settings.currency);
  // Формулы — те же, что в модуле «Финансы» (financeUtils).
  const balance = computeBalance(settings.openingBalance, transactions);
  const safe = computeSafeLimit({ balance: balance + (settings.expectedIncome || 0), upcoming: upcomingPayments(subscriptions), daysLeft: daysLeftInMonth() });
  const spent = sumMonth(transactions, currentMonthKey(), 'expense');
  const goal = goals[0];
  // Пишем прямо в хранилище модуля «Финансы»: виджет перерисуется по событию хранилища.
  const addExpense = (tx) => {
    let list;
    try { list = JSON.parse(getStorage('studentos-finance-transactions')); } catch { list = null; }
    if (!Array.isArray(list)) list = getDefaultTransactions();
    setStorage('studentos-finance-transactions', JSON.stringify([...list, tx]));
    onAdded?.();
  };
  const progress = goal ? goalProgress(goal) : null;

  return (
    <WidgetCard id="w-finance" icon={Wallet} title={t('dashboard.finance.title')} links={[{ to: '/finance', label: t('dashboard.finance.open') }]}>
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t('dashboard.finance.balance')} value={money(balance)} tone={balance < 0 ? 'text-red-600 dark:text-red-400' : ''} />
        <Stat label={t('dashboard.finance.dailyLimit')} value={safe.negative ? t('dashboard.finance.noLimit') : money(Math.floor(safe.limit))} tone={safe.negative ? 'text-red-600 dark:text-red-400' : 'text-brand'} />
        <Stat label={t('dashboard.finance.spent')} value={money(spent)} />
      </div>
      {safe.negative && <p role="status" className="mt-2 text-xs text-red-600 dark:text-red-400">{t('dashboard.finance.negative')}</p>}
      <div className="mt-4 rounded-lg border border-line p-3">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted"><Zap size={13} aria-hidden="true" />{t('finance.quick.title')}</p>
        <QuickAdd currency={settings.currency} onAdd={addExpense} />
      </div>
      <div className="mt-4">
        {goal ? (
          <>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-1.5 font-medium"><Target size={14} className="shrink-0 text-brand" aria-hidden="true" /><span className="truncate">{goal.name}</span></span>
              <span className="shrink-0 text-xs font-semibold text-brand">{Math.round(progress.pct)}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuenow={Math.round(progress.pct)} aria-valuemin={0} aria-valuemax={100} aria-label={goal.name}>
              <div className="h-full rounded-full bg-brand" style={{ width: `${progress.pct}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted">{t('dashboard.finance.goalOf', { saved: money(goal.saved), target: money(goal.target) })}</p>
          </>
        ) : <p className="text-sm text-muted">{t('dashboard.finance.noGoals')}</p>}
      </div>
    </WidgetCard>
  );
}

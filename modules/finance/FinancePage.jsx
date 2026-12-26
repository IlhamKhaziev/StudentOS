import { useMemo, useState } from 'react';
import { AlertTriangle, Banknote, ChartPie, PiggyBank, Receipt, Repeat, Settings, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocalStorageState } from '../../hooks/useLocalStorageState';
import { parseNum } from '../../utils/number';
import AnalyticsTab from './components/AnalyticsTab';
import GoalsTab from './components/GoalsTab';
import SubscriptionsTab from './components/SubscriptionsTab';
import TransactionsTab from './components/TransactionsTab';
import IncomeTab from './components/IncomeTab';
import RatesCard from './components/RatesCard';
import { useRates } from './hooks/useRates';
import { expectedIncome, sanitizeIncomes, sanitizePayments } from './recurring';
import {
  CURRENCIES, DEFAULT_SETTINGS, getDefaultGoals, getDefaultSubscriptions, getDefaultTransactions,
} from './financeDefaults';
import {
  computeBalance, computeSafeLimit, currentMonthKey, daysLeftInMonth, sanitizeGoals,
  sanitizeSubscriptions, sanitizeTransactions, sumMonth, upcomingPayments,
} from './financeUtils';
import { useMoney } from './hooks/useMoney';

const TABS = [
  { id: 'overview', icon: Receipt },
  { id: 'analytics', icon: ChartPie },
  { id: 'income', icon: Banknote },
  { id: 'goals', icon: PiggyBank },
  { id: 'subscriptions', icon: Repeat },
];

function OpeningBalanceInput({ value, onCommit }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(String(value));
  const commit = () => {
    const n = parseNum(draft);
    if (n === null) setDraft(String(value));
    else onCommit(n);
  };
  return (
    <input
      id="opening-balance"
      type="number"
      inputMode="decimal"
      step="any"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      aria-label={t('finance.settings.openingBalance')}
      className="h-10 w-full rounded-xl border border-line bg-app px-3 text-sm tabular-nums focus:border-brand"
    />
  );
}

export default function FinancePage() {
  const { t } = useTranslation();
  const [tab, setTab] = useLocalStorageState('studentos-finance-tab', 'overview');
  const [rawTx, setTransactions] = useLocalStorageState('studentos-finance-transactions', getDefaultTransactions);
  const [rawGoals, setGoals] = useLocalStorageState('studentos-finance-goals', getDefaultGoals);
  const [rawSubs, setSubscriptions] = useLocalStorageState('studentos-finance-subscriptions', getDefaultSubscriptions);
  const [rawSettings, setSettings] = useLocalStorageState('studentos-finance-settings', DEFAULT_SETTINGS);
  const [rawPayments, setPayments] = useLocalStorageState('studentos-finance-payments', []);
  const [rawIncomes, setIncomes] = useLocalStorageState('studentos-finance-incomes', []);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const transactions = useMemo(() => sanitizeTransactions(rawTx), [rawTx]);
  const goals = useMemo(() => sanitizeGoals(rawGoals), [rawGoals]);
  const subscriptions = useMemo(() => sanitizeSubscriptions(rawSubs), [rawSubs]);
  const currency = CURRENCIES.some((c) => c.code === rawSettings?.currency) ? rawSettings.currency : DEFAULT_SETTINGS.currency;
  const openingBalance = Number.isFinite(Number(rawSettings?.openingBalance)) ? Number(rawSettings.openingBalance) : 0;
  const money = useMoney(currency);
  const payments = useMemo(() => sanitizePayments(rawPayments), [rawPayments]);
  const incomes = useMemo(() => sanitizeIncomes(rawIncomes), [rawIncomes]);
  const live = rawSettings?.liveRates !== false;
  const includeIncome = rawSettings?.includeIncome === true;
  const viewCurrency = CURRENCIES.some((c) => c.code === rawSettings?.viewCurrency) && rawSettings.viewCurrency !== currency ? rawSettings.viewCurrency : '';
  const rates = useRates(live);
  const viewMoney = useMoney(viewCurrency || currency);
  const approx = (value) => viewCurrency && <p className="text-xs tabular-nums text-muted" data-testid="approx">≈ {viewMoney(Math.round(rates.convert(value, currency, viewCurrency) * 100) / 100)}</p>;

  const summary = useMemo(() => {
    const key = currentMonthKey();
    const balance = computeBalance(openingBalance, transactions);
    const upcoming = upcomingPayments(subscriptions);
    return {
      balance,
      upcoming,
      income: sumMonth(transactions, key, 'income'),
      expense: sumMonth(transactions, key, 'expense'),
      expected: includeIncome ? expectedIncome(incomes) : 0,
      safe: computeSafeLimit({ balance: balance + (includeIncome ? expectedIncome(incomes) : 0), upcoming, daysLeft: daysLeftInMonth() }),
    };
  }, [transactions, subscriptions, openingBalance, incomes, includeIncome]);

  const activeTab = TABS.some((x) => x.id === tab) ? tab : 'overview';
  const { safe } = summary;
  const limitTone = safe.negative || safe.limit < 0
    ? 'border-red-300 bg-red-50 dark:border-red-500/40 dark:bg-red-500/10'
    : 'border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10';
  const limitText = safe.negative ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300';

  const updateSettings = (patch) => setSettings((prev) => ({ ...prev, currency, openingBalance, ...patch }));

  const cards = [
    { key: 'balance', icon: Wallet, value: money(summary.balance), tone: summary.balance < 0 ? 'text-red-600 dark:text-red-400' : '' },
    { key: 'income', icon: TrendingUp, value: money(summary.income), tone: 'text-emerald-600 dark:text-emerald-400' },
    { key: 'expense', icon: TrendingDown, value: money(summary.expense), tone: 'text-rose-600 dark:text-rose-400' },
  ];

  return (
    <div className="mx-auto max-w-7xl animate-fade-in space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="page-title break-words">{t('finance.title')}</h2>
          <p className="mt-1 text-sm text-muted">{t('finance.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen((v) => !v)}
          aria-expanded={settingsOpen}
          aria-controls="finance-settings"
          aria-label={t('finance.settings.title')}
          title={t('finance.settings.title')}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card transition hover:text-ink ${settingsOpen ? 'text-brand' : 'text-muted'}`}
        >
          <Settings size={18} aria-hidden="true" />
        </button>
      </div>

      {settingsOpen && (
        <section id="finance-settings" className="card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{t('finance.settings.currency')}</span>
            <div role="group" aria-label={t('finance.settings.currency')} className="inline-flex rounded-xl bg-subtle p-1">
              {CURRENCIES.map(({ code, symbol }) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={currency === code}
                  onClick={() => updateSettings({ currency: code })}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${currency === code ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
                >
                  {symbol} {code}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">{t('finance.settings.currencyHint')}</p>
          </div>
          <div>
            <label htmlFor="opening-balance" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
              {t('finance.settings.openingBalance')}
            </label>
            <OpeningBalanceInput key={openingBalance} value={openingBalance} onCommit={(n) => updateSettings({ openingBalance: n })} />
            <p className="mt-2 text-xs text-muted">{t('finance.settings.openingBalanceHint')}</p>
          </div>
        </section>
      )}

      {/* Сводка */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(({ key, icon: Icon, value, tone }) => (
          <div key={key} className="card min-w-0 p-4">
            <div className="flex items-center gap-2 text-muted">
              <Icon size={16} className="shrink-0" aria-hidden="true" />
              <p className="eyebrow min-w-0 break-words leading-tight">{t(`finance.summary.${key}`)}</p>
            </div>
            <p className={`mt-2 break-words text-xl font-bold tabular-nums sm:text-2xl ${tone}`}>{value}</p>
            {approx(summary[key])}
            {key !== 'balance' && <p className="mt-0.5 text-xs text-muted">{t('finance.summary.thisMonth')}</p>}
          </div>
        ))}

        <div className={`min-w-0 rounded-xl border p-4 ${limitTone}`} role={safe.negative ? 'alert' : undefined}>
          <div className={`flex items-center gap-2 ${limitText}`}>
            {safe.negative ? <AlertTriangle size={16} className="shrink-0" aria-hidden="true" /> : <Wallet size={16} className="shrink-0" aria-hidden="true" />}
            <p className="eyebrow min-w-0 break-words leading-tight">{t('finance.limit.title')}</p>
          </div>
          <p className={`mt-2 break-words text-xl font-bold tabular-nums sm:text-2xl ${limitText}`}>
            {money(safe.limit)}
            <span className="ml-1 text-xs font-medium opacity-80">{t('finance.limit.perDay')}</span>
          </p>
          <p className={`mt-0.5 break-words text-xs leading-snug ${limitText} opacity-90`}>
            {safe.negative
              ? t('finance.limit.negative')
              : t(includeIncome ? 'finance.limit.formulaIncome' : 'finance.limit.formula', { balance: money(summary.balance), income: money(summary.expected), upcoming: money(summary.upcoming), days: safe.days })}
          </p>
          {approx(safe.limit)}
        </div>
      </div>

      <RatesCard key={currency} rates={rates} currency={currency} viewCurrency={viewCurrency} live={live} onSettings={updateSettings} />

      {/* Вкладки */}
      <div role="tablist" aria-label={t('finance.tabs.label')} className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {TABS.map(({ id, icon: Icon }) => (
          <button
            key={id}
            id={`finance-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            aria-controls={`finance-panel-${id}`}
            onClick={() => setTab(id)}
            className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition sm:px-4 ${
              activeTab === id ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <Icon size={18} className="shrink-0" aria-hidden="true" />
            <span>{t(`finance.tabs.${id}`)}</span>
          </button>
        ))}
      </div>

      <div key={activeTab} className="animate-fade-in" role="tabpanel" id={`finance-panel-${activeTab}`} aria-labelledby={`finance-tab-${activeTab}`}>
        {activeTab === 'overview' && (
          <TransactionsTab transactions={transactions} setTransactions={setTransactions} currency={currency} money={money} rates={rates} />
        )}
        {activeTab === 'analytics' && <AnalyticsTab transactions={transactions} money={money} />}
        {activeTab === 'goals' && (
          <GoalsTab goals={goals} setGoals={setGoals} setTransactions={setTransactions} incomes={incomes} currency={currency} money={money} />
        )}
        {activeTab === 'income' && (
          <IncomeTab incomes={incomes} setIncomes={setIncomes} setTransactions={setTransactions} includeIncome={includeIncome} onSettings={updateSettings} currency={currency} money={money} />
        )}
        {activeTab === 'subscriptions' && (
          <SubscriptionsTab subscriptions={subscriptions} setSubscriptions={setSubscriptions} transactions={transactions} setTransactions={setTransactions} payments={payments} setPayments={setPayments} currency={currency} money={money} />
        )}
      </div>
    </div>
  );
}

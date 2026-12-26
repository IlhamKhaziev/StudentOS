import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../../hooks/useTheme';
import { formatMonthYear } from '../../../utils/date';
import {
  availableMonths, compactNumber, currentMonthKey, expensesByCategory, monthlySeries, sumMonth,
} from '../financeUtils';

const INCOME_COLOR = '#3E8A5F';
const EXPENSE_COLOR = '#B84A3E';

// Цвета осей и сетки под тему (SVG-атрибуты не всегда принимают CSS-переменные).
const CHART_COLORS = {
  light: { text: '#6C6255', grid: '#D9CFBC', cursor: 'rgba(60,40,15,0.06)' },
  dark: { text: '#A69C8C', grid: '#423C34', cursor: 'rgba(238,232,220,0.07)' },
};

// Тултип оформлен Tailwind-классами с темизированными переменными.
function ChartTooltip({ active, payload, label, money, labelFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-card px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-ink">{labelFormatter ? labelFormatter(label, payload) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey || p.name} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: p.color || p.payload?.fill }} />
          <span>{p.name}:</span>
          <span className="font-semibold tabular-nums text-ink">{money(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function AnalyticsTab({ transactions, money }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const colors = CHART_COLORS[theme === 'dark' ? 'dark' : 'light'];
  const [month, setMonth] = useState(currentMonthKey);

  const months = useMemo(() => availableMonths(transactions), [transactions]);
  const monthsShort = t('common.monthsShort', { returnObjects: true });

  const byCategory = useMemo(
    () => expensesByCategory(transactions, month).map((x) => ({ ...x, name: t(`finance.categories.${x.id}`) })),
    // t меняется при смене языка — пересчитываем названия
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [transactions, month, t],
  );
  const totalExpense = byCategory.reduce((s, x) => s + x.value, 0);
  // Сравнение с прошлым месяцем и число операций по категориям.
  const [py, pm] = month.split('-').map(Number);
  const prevKey = `${pm === 1 ? py - 1 : py}-${String(pm === 1 ? 12 : pm - 1).padStart(2, '0')}`;
  const previous = Object.fromEntries(expensesByCategory(transactions, prevKey).map((x) => [x.id, x.value]));
  const countOf = (id) => transactions.filter((x) => x.type === 'expense' && x.category === id && x.date.startsWith(month)).length;
  const income = sumMonth(transactions, month, 'income');
  const expense = sumMonth(transactions, month, 'expense');

  const series = useMemo(
    () =>
      monthlySeries(transactions, 6).map((x) => ({
        ...x,
        label: Array.isArray(monthsShort) ? monthsShort[x.month] : x.key,
      })),
    [transactions, monthsShort],
  );
  const hasSeriesData = series.some((x) => x.income > 0 || x.expense > 0);

  // Средний расход в день: для текущего месяца — по прошедшим дням.
  const [y, m] = month.split('-').map(Number);
  const isCurrent = month === currentMonthKey();
  const daysCounted = isCurrent ? new Date().getDate() : new Date(y, m, 0).getDate();

  const stats = [
    { key: 'income', value: money(income), cls: 'text-emerald-600 dark:text-emerald-400' },
    { key: 'expense', value: money(expense), cls: 'text-rose-600 dark:text-rose-400' },
    { key: 'net', value: money(income - expense, { sign: income - expense > 0 }), cls: income - expense < 0 ? 'text-rose-600 dark:text-rose-400' : '' },
    { key: 'avgPerDay', value: money(expense / Math.max(1, daysCounted)), cls: '' },
  ];

  const axisTick = { fill: colors.text, fontSize: 12 };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="analytics-month" className="text-sm font-medium text-muted">{t('finance.analytics.month')}</label>
        <select
          id="analytics-month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="h-10 rounded-xl border border-line bg-card px-3 text-sm focus:border-brand"
        >
          {months.map((k) => (
            <option key={k} value={k}>{formatMonthYear(k)}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ key, value, cls }) => (
          <div key={key} className="card min-w-0 p-4">
            <p className="truncate text-xs text-muted">{t(`finance.analytics.${key}`)}</p>
            <p className={`mt-1 break-words text-lg font-bold tabular-nums sm:text-xl ${cls}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Круговая диаграмма */}
        <section className="card p-5">
          <h3 className="font-semibold">{t('finance.analytics.expensesByCategory')}</h3>
          {byCategory.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted">{t('finance.analytics.noExpenses')}</p>
          ) : (
            <>
              <div className="relative mx-auto mt-2 h-60 w-full max-w-xs" role="img" aria-label={t('finance.analytics.expensesByCategory')}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                      {byCategory.map((x) => (
                        <Cell key={x.id} fill={x.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip money={money} labelFormatter={(_, p) => p?.[0]?.name} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
                  <span className="text-xs text-muted">{t('finance.analytics.total')}</span>
                  <span className="break-words text-base font-bold tabular-nums sm:text-lg">{money(totalExpense)}</span>
                </div>
              </div>
              <ul className="mt-4 space-y-2">
                {byCategory.map((x) => {
                  const share = Math.round((x.value / totalExpense) * 100);
                  const diff = x.value - (previous[x.id] || 0);
                  return (
                    <li key={x.id} className="text-sm" data-testid="category-row">
                      <div className="flex items-center gap-3">
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: x.color }} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{x.name}</span>
                        <span className="shrink-0 tabular-nums text-muted">{share}%</span>
                        <span className="w-28 shrink-0 text-right font-medium tabular-nums">{money(x.value)}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle" aria-hidden="true"><div className="h-full rounded-full" style={{ width: `${share}%`, backgroundColor: x.color }} /></div>
                      <p className="mt-0.5 flex flex-wrap justify-between gap-x-2 text-xs text-muted">
                        <span>{t('finance.analytics.operations', { value: countOf(x.id) })}</span>
                        <span className={`tabular-nums ${diff > 0 ? 'text-rose-600 dark:text-rose-400' : diff < 0 ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                          {diff === 0 ? t('finance.analytics.same') : t(diff > 0 ? 'finance.analytics.more' : 'finance.analytics.less', { value: money(Math.abs(diff)) })}
                        </span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        {/* Доходы vs расходы */}
        <section className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">{t('finance.analytics.incomeVsExpense')}</h3>
            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: INCOME_COLOR }} />{t('finance.types.income')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: EXPENSE_COLOR }} />{t('finance.types.expense')}</span>
            </div>
          </div>
          <p className="mt-0.5 text-xs text-muted">{t('finance.analytics.lastMonths')}</p>
          {hasSeriesData ? (
            <div className="mt-4 h-72 w-full" role="img" aria-label={t('finance.analytics.incomeVsExpense')}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ top: 4, right: 4, left: -8, bottom: 0 }} barGap={4}>
                  <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: colors.grid }} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={compactNumber} width={52} />
                  <Tooltip
                    cursor={{ fill: colors.cursor }}
                    content={<ChartTooltip money={money} labelFormatter={(_, p) => formatMonthYear(p?.[0]?.payload?.key || '')} />}
                  />
                  <Bar dataKey="income" name={t('finance.types.income')} fill={INCOME_COLOR} radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  <Bar dataKey="expense" name={t('finance.types.expense')} fill={EXPENSE_COLOR} radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-16 text-center text-sm text-muted">{t('finance.analytics.noData')}</p>
          )}
        </section>
      </div>
    </div>
  );
}

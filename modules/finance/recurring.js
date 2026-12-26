// История оплат подписок, регулярные доходы и план накоплений — чистые функции.
import { addDaysISO, addMonthsISO, daysUntil, toISODate, todayISO } from '../../utils/date';

const isObj = (x) => x && typeof x === 'object';
const isISO = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const round2 = (n) => Math.round(n * 100) / 100;

export function sanitizePayments(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => isObj(x) && x.id && typeof x.name === 'string' && Number(x.amount) > 0 && isISO(x.date))
    .map((x) => ({ ...x, amount: Number(x.amount) }));
}

export function sanitizeIncomes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => isObj(x) && x.id && typeof x.name === 'string' && Number(x.amount) > 0 && isISO(x.nextDate))
    .map((x) => ({ ...x, amount: Number(x.amount), period: x.period === 'weekly' ? 'weekly' : 'monthly' }));
}

/** Записанные оплаты плюс старые расходы категории «Подписки», у которых ещё нет записи в истории. */
export function paymentHistory(payments, transactions) {
  const linked = new Set(payments.map((p) => p.txId).filter(Boolean));
  const legacy = transactions
    .filter((t) => t.type === 'expense' && t.category === 'subscriptions' && !linked.has(t.id))
    .map((t) => ({ id: `tx-${t.id}`, name: t.note, amount: t.amount, date: t.date, txId: t.id, fromOperations: true }));
  return [...payments, ...legacy].sort((a, b) => b.date.localeCompare(a.date));
}

export const PERIODS = ['month', 'prevMonth', 'days30', 'days90', 'all', 'custom'];

export function periodRange(period, custom = {}, now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  if (period === 'month') return { from: toISODate(new Date(y, m, 1)), to: toISODate(new Date(y, m + 1, 0)) };
  if (period === 'prevMonth') return { from: toISODate(new Date(y, m - 1, 1)), to: toISODate(new Date(y, m, 0)) };
  if (period === 'days30') return { from: addDaysISO(-29, now), to: toISODate(now) };
  if (period === 'days90') return { from: addDaysISO(-89, now), to: toISODate(now) };
  if (period === 'custom') {
    const from = isISO(custom.from) ? custom.from : '';
    const to = isISO(custom.to) ? custom.to : '';
    return from && to && from > to ? { from: to, to: from } : { from, to };
  }
  return { from: '', to: '' };
}

export const inRange = (date, { from, to }) => (!from || date >= from) && (!to || date <= to);

/* ---------- Регулярные доходы ---------- */

/** Следующая дата. Для месячных держим исходное число: 31 янв → 28 фев → 31 мар. */
export function nextIncomeDate(income) {
  if (income.period === 'weekly') return addDaysISO(7, new Date(`${income.nextDate}T00:00:00`));
  const moved = addMonthsISO(income.nextDate, 1);
  const [y, m, d] = moved.split('-').map(Number);
  const anchor = Number(income.anchorDay) || d;
  return toISODate(new Date(y, m - 1, Math.min(anchor, new Date(y, m, 0).getDate())));
}

export const incomePerMonth = (incomes) => incomes.reduce((s, x) => s + (x.period === 'weekly' ? (x.amount * 52) / 12 : x.amount), 0);

/** Сколько ещё должно прийти до конца месяца (просроченное ожидание тоже считается). */
export function expectedIncome(incomes, now = new Date()) {
  const end = toISODate(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  return incomes.reduce((sum, income) => {
    let next = income;
    let total = 0;
    for (let i = 0; i < 12 && next.nextDate <= end; i += 1) {
      total += next.amount;
      next = { ...next, nextDate: nextIncomeDate(next) };
    }
    return sum + total;
  }, 0);
}

/* ---------- План накоплений ---------- */

export function savingPlan(goal, now = new Date()) {
  const remaining = Math.max(0, round2(goal.target - goal.saved));
  if (remaining === 0) return { remaining };
  const plan = { remaining };
  if (goal.deadline) {
    const days = daysUntil(goal.deadline, now);
    if (days > 0) {
      // Округляем вверх и не делим на доли периода: за 3 дня «в неделю» = весь остаток.
      plan.perWeek = Math.ceil(remaining / Math.max(1, days / 7));
      plan.perMonth = Math.ceil(remaining / Math.max(1, days / 30.44));
    }
  }
  const pace = Number(goal.pace);
  if (pace > 0) {
    const months = Math.ceil(remaining / pace);
    if (months <= 600) {
      plan.months = months;
      plan.reachDate = addMonthsISO(todayISO(), months);
      plan.late = Boolean(goal.deadline) && plan.reachDate > goal.deadline;
    }
  }
  return plan;
}

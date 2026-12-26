import { daysUntil, todayISO } from '../../utils/date';
import { computeBalance, computeSafeLimit, daysLeftInMonth, upcomingPayments } from '../finance/financeUtils';

export const URGENT_DAYS = 3;
export const BUDGET_WARN = 0.8;
// Обязательные платежи и копилка — не «повседневные траты».
const NOT_DAILY = new Set(['subscriptions', 'savings']);

/** Насколько близок сегодняшний расход к безопасному дневному лимиту. null — всё спокойно или данных нет. */
export function budgetAlert({ transactions, subscriptions, finance }, now = new Date()) {
  if (transactions.length === 0) return null;
  const today = todayISO();
  const spent = transactions
    .filter((x) => x.type === 'expense' && x.date === today && !NOT_DAILY.has(x.category))
    .reduce((sum, x) => sum + x.amount, 0);
  // Лимит считаем «на начало дня»: сегодняшние траты возвращаем в остаток.
  const balance = computeBalance(finance.openingBalance, transactions) + spent + (finance.expectedIncome || 0);
  const { limit } = computeSafeLimit({ balance, upcoming: upcomingPayments(subscriptions, now), daysLeft: daysLeftInMonth(now) });
  if (limit <= 0) return { level: 'danger', noFunds: true, spent, limit: 0, ratio: 1 };
  const ratio = spent / limit;
  if (ratio < BUDGET_WARN) return null;
  return { level: ratio > 1 ? 'danger' : 'warn', noFunds: false, spent, limit: Math.floor(limit), ratio };
}

/** Всё срочное одним списком: сначала самое горящее. */
export function buildUrgent(snapshot, now = new Date()) {
  const items = [];
  snapshot.tasks.forEach((task) => {
    if (task.status === 'done' || !task.deadline) return;
    const days = daysUntil(task.deadline, now);
    if (Number.isNaN(days) || days > URGENT_DAYS) return;
    items.push({ key: `task-${task.id}`, kind: 'task', title: task.title, days, level: days <= 0 ? 'danger' : 'warn', order: days, to: '/study', tab: ['studentos-study-tab', 'kanban'] });
  });
  snapshot.subscriptions.forEach((sub) => {
    const days = daysUntil(sub.nextDate, now);
    if (days > URGENT_DAYS) return;
    items.push({ key: `sub-${sub.id}`, kind: 'sub', title: sub.name, amount: sub.amount, days, level: days < 0 ? 'danger' : 'warn', order: days + 0.5, to: '/finance', tab: ['studentos-finance-tab', 'subscriptions'] });
  });
  const budget = budgetAlert(snapshot, now);
  if (budget) items.push({ key: 'budget', kind: 'budget', ...budget, order: budget.level === 'danger' ? -0.25 : 0.75, to: '/finance', tab: ['studentos-finance-tab', 'overview'] });
  return items.sort((a, b) => a.order - b.order);
}

/** Задачи на сегодня: просроченные, с дедлайном сегодня и «в процессе»; если таких нет — ближайшие. */
export function focusTasks(tasks, limit = 4) {
  const today = todayISO();
  const open = tasks
    .filter((x) => x.status !== 'done')
    .sort((a, b) => (a.deadline || '9999-99-99').localeCompare(b.deadline || '9999-99-99'));
  const todays = open.filter((x) => x.status === 'inProgress' || (x.deadline && x.deadline <= today));
  const list = todays.length > 0 ? todays : open;
  return { items: list.slice(0, limit), more: Math.max(0, list.length - limit), isToday: todays.length > 0 };
}

export function greetingKey(hour) {
  if (hour >= 23 || hour < 5) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'day';
  return 'evening';
}

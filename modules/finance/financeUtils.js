import { addMonthsISO, daysUntil, toISODate, todayISO } from '../../utils/date';
import { CATEGORY_BY_ID, FALLBACK_CATEGORY } from './financeDefaults';

export const SYMBOLS = { KZT: '₸', USD: '$', EUR: '€' };
const round2 = (n) => Math.round(n * 100) / 100;

/* ---------- Санитизация данных из localStorage ---------- */

const isObj = (x) => x && typeof x === 'object';
const isISO = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

export function sanitizeTransactions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => isObj(x) && x.id && (x.type === 'income' || x.type === 'expense') && Number.isFinite(Number(x.amount)) && isISO(x.date))
    .map((x) => ({ ...x, amount: Number(x.amount), note: typeof x.note === 'string' ? x.note : '' }));
}

export function sanitizeGoals(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => isObj(x) && x.id && typeof x.name === 'string' && Number(x.target) > 0)
    .map((x) => ({ ...x, target: Number(x.target), saved: Math.max(0, Number(x.saved) || 0), deadline: isISO(x.deadline) ? x.deadline : '' }));
}

export function sanitizeSubscriptions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => isObj(x) && x.id && typeof x.name === 'string' && Number(x.amount) > 0 && isISO(x.nextDate))
    .map((x) => ({ ...x, amount: Number(x.amount), period: x.period === 'yearly' ? 'yearly' : 'monthly' }));
}

/* ---------- Форматирование ---------- */

export function formatMoney(amount, currency, lang, { sign = false } = {}) {
  const value = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(value);
  const digits = currency === 'KZT' ? 0 : Number.isInteger(abs) ? 0 : 2;
  const num = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(abs);
  const symbol = SYMBOLS[currency] || currency;
  const prefix = abs < 0.005 ? '' : value < 0 ? '−' : sign ? '+' : '';
  if (lang === 'en' && currency !== 'KZT') return `${prefix}${symbol}${num}`;
  return `${prefix}${num}\u00A0${symbol}`;
}

// Компактные подписи осей графика: 12k, 1.5M.
export function compactNumber(n) {
  const abs = Math.abs(n);
  if (abs >= 1e6) return `${Number((n / 1e6).toFixed(1))}M`;
  if (abs >= 1e3) return `${Number((n / 1e3).toFixed(1))}k`;
  return String(n);
}

/* ---------- Месяцы и баланс ---------- */

export const monthKeyOf = (iso) => iso.slice(0, 7);
export const currentMonthKey = () => todayISO().slice(0, 7);

export function availableMonths(transactions) {
  return [...new Set([currentMonthKey(), ...transactions.map((x) => monthKeyOf(x.date))])].sort().reverse();
}

export function computeBalance(opening, transactions) {
  return transactions.reduce((sum, x) => sum + (x.type === 'income' ? x.amount : -x.amount), Number(opening) || 0);
}

export function sumMonth(transactions, key, type) {
  return transactions
    .filter((x) => x.type === type && monthKeyOf(x.date) === key)
    .reduce((sum, x) => sum + x.amount, 0);
}

export function daysLeftInMonth(now = new Date()) {
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return last - now.getDate() + 1; // включая сегодняшний день
}

/* ---------- Подписки ---------- */

export const monthlyEquivalent = (sub) => (sub.period === 'yearly' ? sub.amount / 12 : sub.amount);

export function advanceDate(iso, period) {
  return addMonthsISO(iso, period === 'yearly' ? 12 : 1);
}

// Обязательные платежи до конца текущего месяца (включая просроченные, но ещё не оплаченные).
export function upcomingPayments(subscriptions, now = new Date()) {
  const endOfMonth = toISODate(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  return subscriptions.filter((s) => s.nextDate <= endOfMonth).reduce((sum, s) => sum + s.amount, 0);
}

/* ---------- Дневной безопасный лимит ---------- */

export function computeSafeLimit({ balance, upcoming, daysLeft }) {
  const days = Math.max(1, daysLeft);
  const free = balance - upcoming;
  return { free, days, limit: free / days, negative: free < 0 };
}

/* ---------- Аналитика ---------- */

export function expensesByCategory(transactions, key) {
  const map = new Map();
  transactions
    .filter((x) => x.type === 'expense' && monthKeyOf(x.date) === key)
    .forEach((x) => map.set(x.category, (map.get(x.category) || 0) + x.amount));
  return [...map.entries()]
    .map(([id, value]) => ({ id, value: round2(value), color: (CATEGORY_BY_ID[id] || FALLBACK_CATEGORY).color }))
    .sort((a, b) => b.value - a.value);
}

// Доходы и расходы за последние n месяцев (включая текущий).
export function monthlySeries(transactions, n = 6, now = new Date()) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    const key = toISODate(d).slice(0, 7);
    return {
      key,
      month: d.getMonth(),
      income: round2(sumMonth(transactions, key, 'income')),
      expense: round2(sumMonth(transactions, key, 'expense')),
    };
  });
}

/* ---------- Фильтры ---------- */

export function filterTransactions(transactions, { month, type, category, q }) {
  const query = q.trim().toLowerCase();
  return transactions.filter(
    (x) =>
      (month === 'all' || monthKeyOf(x.date) === month) &&
      (type === 'all' || x.type === type) &&
      (category === 'all' || x.category === category) &&
      (!query || (x.note || '').toLowerCase().includes(query)),
  );
}

// Новые сверху; внутри одного дня — позже добавленные выше.
export function sortTransactions(transactions) {
  return transactions
    .map((x, index) => ({ x, index }))
    .sort((a, b) => (a.x.date === b.x.date ? b.index - a.index : a.x.date < b.x.date ? 1 : -1))
    .map(({ x }) => x);
}

/* ---------- Цели ---------- */

export function goalProgress(goal) {
  const pct = Math.min(100, (goal.saved / goal.target) * 100);
  return { pct, remaining: Math.max(0, goal.target - goal.saved), reached: goal.saved >= goal.target };
}

// Сколько откладывать в месяц, чтобы успеть к дедлайну.
export function monthlyNeeded(goal, now = new Date()) {
  const { remaining, reached } = goalProgress(goal);
  if (reached || !goal.deadline) return null;
  const days = daysUntil(goal.deadline, now);
  if (days <= 0) return null;
  return Math.ceil(remaining / Math.max(1, Math.ceil(days / 30)));
}

/* ---------- CSV ---------- */

// Защита от CSV-инъекций: ячейки, начинающиеся с = + - @, Excel выполнил бы как формулу.
function csvText(value, delimiter) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/["\r\n]/.test(s) || s.includes(delimiter)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsv(transactions, { headers, typeLabel, categoryLabel, currency, delimiter }) {
  const decimalComma = delimiter === ';';
  const rows = [headers.map((h) => csvText(h, delimiter)).join(delimiter)];
  // Порядок строк задаёт вызывающий код (уже отсортированный список).
  transactions.forEach((x) => {
    const amount = String(round2(x.amount));
    rows.push(
      [
        x.date,
        csvText(typeLabel(x.type), delimiter),
        csvText(categoryLabel(x.category), delimiter),
        decimalComma ? amount.replace('.', ',') : amount,
        currency,
        csvText(x.note, delimiter),
      ].join(delimiter),
    );
  });
  return `\uFEFF${rows.join('\r\n')}\r\n`; // BOM — чтобы Excel распознал UTF-8
}

export function downloadCsv(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { round2 };

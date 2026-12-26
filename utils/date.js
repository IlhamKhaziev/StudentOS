import i18n from '../i18n';

// YYYY-MM-DD в локальном часовом поясе.
export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function addDaysISO(days, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return toISODate(d);
}

// Короткая дата («20 дек.» / «Dec 20») из словарей — не зависит от Intl-данных браузера.
export function formatShortDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const months = i18n.t('common.monthsShort', { returnObjects: true });
  return i18n.t('common.dateShort', { day: d.getDate(), month: Array.isArray(months) ? months[d.getMonth()] : '' });
}

// Прибавляет месяцы, не вылезая за конец короткого месяца (31 янв + 1 мес = 28/29 фев).
export function addMonthsISO(iso, months) {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return toISODate(new Date(target.getFullYear(), target.getMonth(), Math.min(d, lastDay)));
}

// Сколько календарных дней от сегодняшнего дня до даты (отрицательное — дата в прошлом).
export function daysUntil(iso, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(`${iso}T00:00:00`);
  return Math.round((target - today) / 86400000);
}

export function formatMonthYear(key) {
  const [y, m] = key.split('-').map(Number);
  const months = i18n.t('common.monthsShort', { returnObjects: true });
  return `${Array.isArray(months) ? months[m - 1] : m} ${y}`;
}

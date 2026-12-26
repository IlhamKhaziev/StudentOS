import {
  Award, Briefcase, Bus, CirclePlus, Clapperboard, Ellipsis, GraduationCap, HandHeart,
  HeartPulse, Home, PiggyBank, Repeat, ShoppingBag, Utensils,
} from 'lucide-react';
import i18n from '../../i18n';
import { uid } from '../../utils/id';
import { addDaysISO, addMonthsISO, toISODate } from '../../utils/date';

export const CURRENCIES = [
  { code: 'KZT', symbol: '₸' },
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
];

export const DEFAULT_SETTINGS = { currency: 'KZT', openingBalance: 15000 };

// Названия категорий — в словарях: finance.categories.<id>
export const CATEGORIES = [
  { id: 'food', type: 'expense', icon: Utensils, color: '#C2703A' },
  { id: 'transport', type: 'expense', icon: Bus, color: '#3F7CA3' },
  { id: 'housing', type: 'expense', icon: Home, color: '#8A6A4F' },
  { id: 'study', type: 'expense', icon: GraduationCap, color: '#4A6F8F' },
  { id: 'entertainment', type: 'expense', icon: Clapperboard, color: '#B5536B' },
  { id: 'health', type: 'expense', icon: HeartPulse, color: '#B84A3E' },
  { id: 'subscriptions', type: 'expense', icon: Repeat, color: '#2F8277' },
  { id: 'shopping', type: 'expense', icon: ShoppingBag, color: '#B8962E' },
  { id: 'savings', type: 'expense', icon: PiggyBank, color: '#3E8A5F' },
  { id: 'otherExpense', type: 'expense', icon: Ellipsis, color: '#7D7568' },
  { id: 'scholarship', type: 'income', icon: Award, color: '#3E8A5F' },
  { id: 'parttime', type: 'income', icon: Briefcase, color: '#3F7CA3' },
  { id: 'support', type: 'income', icon: HandHeart, color: '#8A6A4F' },
  { id: 'otherIncome', type: 'income', icon: CirclePlus, color: '#7D7568' },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const FALLBACK_CATEGORY = { id: 'otherExpense', type: 'expense', icon: Ellipsis, color: '#7D7568' };

/* ---------- Демо-данные первого запуска (на языке интерфейса) ---------- */

const tr = (key) => i18n.t(key);

// [день, тип, категория, сумма, ключ комментария, «плавающая» сумма]
const MONTH_TEMPLATE = [
  [1, 'income', 'support', 50000, 'support', false],
  [5, 'income', 'scholarship', 42000, 'scholarship', false],
  [12, 'income', 'parttime', 28000, 'parttime', true],
  [1, 'expense', 'housing', 38000, 'rent', false],
  [2, 'expense', 'food', 9500, 'groceries', true],
  [9, 'expense', 'food', 8200, 'groceries', true],
  [16, 'expense', 'food', 9000, 'groceries', true],
  [23, 'expense', 'food', 7800, 'groceries', true],
  [6, 'expense', 'food', 3200, 'cafe', true],
  [19, 'expense', 'food', 2800, 'cafe', true],
  [3, 'expense', 'transport', 5000, 'transport', false],
  [14, 'expense', 'entertainment', 6500, 'cinema', true],
  [21, 'expense', 'entertainment', 4500, 'cinema', true],
  [8, 'expense', 'study', 7000, 'books', true],
  [10, 'expense', 'subscriptions', 1990, 'music', false],
  [17, 'expense', 'health', 3500, 'pharmacy', true],
  [24, 'expense', 'shopping', 12000, 'clothes', true],
];
const FACTORS = [1, 0.94, 1.08, 0.97, 1.04, 1];

export function getDefaultTransactions() {
  const now = new Date();
  const result = [];
  for (let ago = 5; ago >= 0; ago -= 1) {
    const first = new Date(now.getFullYear(), now.getMonth() - ago, 1);
    const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const factor = FACTORS[5 - ago];
    MONTH_TEMPLATE.forEach(([day, type, category, amount, noteKey, vary]) => {
      const d = Math.min(day, lastDay);
      if (ago === 0 && d > now.getDate()) return; // будущих операций в демо нет
      result.push({
        id: uid(),
        type,
        category,
        amount: vary ? Math.round((amount * factor) / 100) * 100 : amount,
        date: toISODate(new Date(first.getFullYear(), first.getMonth(), d)),
        note: tr(`finance.demo.notes.${noteKey}`),
      });
    });
  }
  return result;
}

export function getDefaultGoals() {
  return [
    {
      id: uid(),
      name: tr('finance.demo.goals.laptop'),
      target: 350000,
      saved: 120000,
      deadline: addMonthsISO(addDaysISO(0), 6),
      createdAt: new Date().toISOString(),
    },
    {
      id: uid(),
      name: tr('finance.demo.goals.trip'),
      target: 40000,
      saved: 28000,
      deadline: addMonthsISO(addDaysISO(0), 2),
      createdAt: new Date().toISOString(),
    },
  ];
}

export function getDefaultSubscriptions() {
  return [
    { id: uid(), name: tr('finance.demo.subs.music'), amount: 1990, period: 'monthly', nextDate: addDaysISO(2) },
    { id: uid(), name: tr('finance.demo.subs.cloud'), amount: 990, period: 'monthly', nextDate: addDaysISO(11) },
    { id: uid(), name: tr('finance.demo.subs.mobile'), amount: 2500, period: 'monthly', nextDate: addDaysISO(20) },
    { id: uid(), name: tr('finance.demo.subs.course'), amount: 18000, period: 'yearly', nextDate: addDaysISO(75) },
  ];
}

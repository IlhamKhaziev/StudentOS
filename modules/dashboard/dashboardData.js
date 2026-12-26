import { getStorage } from '../../utils/storage';
import { todayISO, daysUntil } from '../../utils/date';
import { getDefaultTasks } from '../study/studyDefaults';
import { getDefaultTransactions, getDefaultGoals, getDefaultSubscriptions, DEFAULT_SETTINGS } from '../finance/financeDefaults';
import { expectedIncome, sanitizeIncomes } from '../finance/recurring';
import { sanitizeGoals, sanitizeSubscriptions, sanitizeTransactions } from '../finance/financeUtils';
import { getDefaultFolders, getDefaultNotes } from '../files/filesDefaults';
import { sanitizeFiles, sanitizeFolders, sanitizeNotes } from '../files/filesUtils';
import { getDefaultApplications, getDefaultResume } from '../career/careerDefaults';
import { sanitizeApplications, sanitizeResume } from '../career/careerUtils';

// Единая точка чтения данных всех модулей для дашборда, поиска и уведомлений.
// Если модуль ещё не открывали (ключа нет), берём демо-данные — как это сделает сам модуль при первом запуске.
function read(key, fallback) {
  const raw = getStorage(key);
  if (raw !== null) {
    try {
      return JSON.parse(raw);
    } catch {
      /* повреждённые данные — используем демо */
    }
  }
  return fallback();
}

const isObj = (x) => x && typeof x === 'object';
const alive = (x) => !x.deletedAt;

export function readSnapshot() {
  const tasks = read('studentos-study-tasks', getDefaultTasks);
  const settings = read('studentos-finance-settings', () => DEFAULT_SETTINGS);
  const sessions = read('studentos-pomo-sessions', () => []);
  return {
    tasks: (Array.isArray(tasks) ? tasks : [])
      .filter((x) => isObj(x) && typeof x.id === 'string')
      .map((x) => ({
        ...x,
        title: typeof x.title === 'string' ? x.title : '',
        description: typeof x.description === 'string' ? x.description : '',
        subject: typeof x.subject === 'string' ? x.subject : '',
        deadline: typeof x.deadline === 'string' ? x.deadline : '',
      })),
    sessions: Array.isArray(sessions) ? sessions.filter((s) => isObj(s) && Number.isFinite(Number(s.minutes))).map((s) => ({ ...s, minutes: Number(s.minutes) })) : [],
    transactions: sanitizeTransactions(read('studentos-finance-transactions', getDefaultTransactions)),
    goals: sanitizeGoals(read('studentos-finance-goals', getDefaultGoals)),
    subscriptions: sanitizeSubscriptions(read('studentos-finance-subscriptions', getDefaultSubscriptions)),
    finance: {
      currency: ['KZT', 'USD', 'EUR'].includes(settings?.currency) ? settings.currency : 'KZT',
      openingBalance: Number(settings?.openingBalance) || 0,
      // Ожидаемые до конца месяца регулярные поступления — только если пользователь включил их в лимит.
      expectedIncome: settings?.includeIncome === true ? expectedIncome(sanitizeIncomes(read('studentos-finance-incomes', () => []))) : 0,
    },
    folders: sanitizeFolders(read('studentos-files-folders', getDefaultFolders)).filter(alive),
    files: sanitizeFiles(read('studentos-files-files', () => [])).filter(alive),
    notes: sanitizeNotes(read('studentos-files-notes', getDefaultNotes)).filter(alive),
    resume: sanitizeResume(read('studentos-career-resume', getDefaultResume), getDefaultResume()),
    applications: sanitizeApplications(read('studentos-career-applications', getDefaultApplications)),
  };
}

// Незавершённые задачи: сначала по дедлайну, без дедлайна — в конце.
export function openTasksByDeadline(tasks) {
  return tasks
    .filter((x) => x.status !== 'done')
    .sort((a, b) => (a.deadline || '9999-99-99').localeCompare(b.deadline || '9999-99-99'));
}

/* ---------- Уведомления ---------- */

export const SUBSCRIPTION_ALERT_DAYS = 3;

// Просроченные задачи, дедлайны сегодня/завтра и подписки, до списания которых ≤ 3 дней.
export function buildNotifications(snapshot) {
  const today = todayISO();
  const items = [];

  snapshot.tasks.filter((x) => x.status !== 'done' && x.deadline).forEach((task) => {
    const days = daysUntil(task.deadline);
    if (days > 1) return;
    const kind = days < 0 ? 'taskOverdue' : days === 0 ? 'taskToday' : 'taskTomorrow';
    items.push({ key: `${kind}:${task.id}:${today}`, kind, title: task.title, days, route: '/study', module: 'study', severity: days < 0 ? 'danger' : 'warn', order: days });
  });

  snapshot.subscriptions.forEach((sub) => {
    const days = daysUntil(sub.nextDate);
    if (days > SUBSCRIPTION_ALERT_DAYS) return;
    items.push({ key: `subDue:${sub.id}:${today}`, kind: 'subDue', title: sub.name, days, amount: sub.amount, route: '/finance', module: 'finance', severity: days < 0 ? 'danger' : 'info', order: days + 0.5 });
  });

  return items.sort((a, b) => a.order - b.order);
}

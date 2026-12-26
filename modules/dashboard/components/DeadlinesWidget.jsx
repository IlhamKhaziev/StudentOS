import { CalendarClock, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import WidgetCard from './WidgetCard';
import { openTasksByDeadline } from '../dashboardData';
import { daysUntil, formatShortDate } from '../../../utils/date';

const LIMIT = 5;

function dueLabel(task, t) {
  if (!task.deadline) return { text: t('dashboard.deadlines.noDeadline'), tone: 'muted' };
  const days = daysUntil(task.deadline);
  if (days < 0) return { text: t('dashboard.deadlines.overdue', { value: -days }), tone: 'danger' };
  if (days === 0) return { text: t('dashboard.deadlines.today'), tone: 'warn' };
  if (days === 1) return { text: t('dashboard.deadlines.tomorrow'), tone: 'warn' };
  return { text: `${t('dashboard.deadlines.inDays', { value: days })} · ${formatShortDate(task.deadline)}`, tone: 'muted' };
}

const TONES = {
  danger: 'text-red-600 dark:text-red-400',
  warn: 'text-amber-600 dark:text-amber-400',
  muted: 'text-muted',
};

export default function DeadlinesWidget({ tasks }) {
  const { t } = useTranslation();
  const open = openTasksByDeadline(tasks);
  const shown = open.slice(0, LIMIT);

  return (
    <WidgetCard id="w-deadlines" icon={CalendarClock} title={t('dashboard.deadlines.title')} links={[{ to: '/study', label: t('dashboard.deadlines.open') }]}>
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted">
          <CheckCircle2 size={28} className="text-emerald-500" aria-hidden="true" />{t('dashboard.deadlines.empty')}
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((task) => {
            const due = dueLabel(task, t);
            return (
              <li key={task.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">{task.title || t('dashboard.untitled')}</p>
                  {task.subject && <p className="truncate text-xs text-muted">{task.subject}</p>}
                </div>
                <span className={`shrink-0 text-right text-xs font-medium ${TONES[due.tone]}`}>{due.text}</span>
              </li>
            );
          })}
        </ul>
      )}
      {open.length > LIMIT && <p className="mt-2 text-xs text-muted">{t('dashboard.deadlines.more', { value: open.length - LIMIT })}</p>}
    </WidgetCard>
  );
}

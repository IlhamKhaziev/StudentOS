import { useEffect, useState } from 'react';
import { Play, Target, Timer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import WidgetCard from './WidgetCard';
import { focusTasks } from '../urgent';
import { useProfile } from '../../account/profile';
import { computeStats, formatMinutes, isOverdue } from '../../study/studyUtils';
import { DEFAULT_SETTINGS } from '../../study/hooks/usePomodoro';
import { runCommand } from '../../../utils/commands';
import { formatShortDate } from '../../../utils/date';
import { getStorage, setStorage } from '../../../utils/storage';
import { unlockAudio } from '../../../utils/sound';

function readJson(key, fallback) {
  try {
    return JSON.parse(getStorage(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

// Состояние таймера для дашборда; сам таймер и запись сессий живут в модуле «Учёба».
function readTimer() {
  const timer = readJson('studentos-pomo-timer', {});
  const minutes = Number(readJson('studentos-pomo-settings', {}).focus) || DEFAULT_SETTINGS.focus;
  const running = timer.status === 'running';
  const remaining = running ? Math.max(0, Math.ceil((Number(timer.endAt) - Date.now()) / 1000)) : Number(timer.remaining) || 0;
  return { status: timer.status || 'idle', mode: timer.mode || 'focus', remaining, minutes };
}

function useTimerState() {
  const [state, setState] = useState(readTimer);
  useEffect(() => {
    const id = setInterval(() => setState(readTimer()), 1000);
    return () => clearInterval(id);
  }, []);
  return state;
}

const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function FocusTodayWidget({ tasks, sessions }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [profile] = useProfile();
  const timer = useTimerState();
  const { items, more, isToday } = focusTasks(tasks);
  const done = computeStats(sessions).today;
  const percent = Math.min(100, Math.round((done.minutes / profile.focusGoal) * 100));
  const running = timer.status === 'running';
  const paused = timer.status === 'paused' && timer.mode === 'focus';

  const openTimer = (command) => {
    setStorage('studentos-study-tab', JSON.stringify('pomodoro'));
    if (command) {
      unlockAudio(); // разрешение на звук — по клику пользователя
      // Демо-задачи ещё не сохранены: фиксируем их id, чтобы таймер нашёл выбранную задачу.
      if (getStorage('studentos-study-tasks') === null) setStorage('studentos-study-tasks', JSON.stringify(tasks));
      runCommand('focus', command);
    }
    navigate('/study');
  };

  return (
    <WidgetCard id="w-focus" icon={Target} title={t('dashboard.focus.title')} links={[{ to: '/study', label: t('dashboard.career.openStudy') }]}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{t('dashboard.focus.progress')}</span>
        <span className="tabular-nums text-muted">{formatMinutes(t, done.minutes)} / {formatMinutes(t, profile.focusGoal)}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={t('dashboard.focus.progress')}>
        <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
      </div>

      <button type="button" data-testid="focus-start" onClick={() => openTimer(running ? null : {})}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-card hover:opacity-90 dark:text-stone-900">
        {running ? <Timer size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        {running && <span className="tabular-nums">{t('dashboard.focus.openTimer', { time: clock(timer.remaining) })}</span>}
        {!running && (paused ? t('dashboard.focus.resume', { time: clock(timer.remaining) }) : t('dashboard.focus.start', { value: timer.minutes }))}
      </button>

      <p className="mb-1 mt-4 text-xs font-semibold uppercase tracking-wide text-muted">{t(isToday ? 'dashboard.focus.today' : 'dashboard.focus.next')}</p>
      {items.length === 0 ? (
        <p className="py-3 text-sm text-muted">{t('dashboard.focus.empty')}</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((task) => (
            <li key={task.id} className="flex items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">{task.title || t('dashboard.untitled')}</p>
                <p className={`truncate text-xs ${isOverdue(task) ? 'text-red-600 dark:text-red-400' : 'text-muted'}`}>
                  {[task.subject, task.deadline && formatShortDate(task.deadline)].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button type="button" disabled={running} onClick={() => openTimer({ taskId: task.id })} data-testid="focus-task"
                aria-label={t('dashboard.focus.startTask', { title: task.title })} title={t('dashboard.focus.startTask', { title: task.title })}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-brand hover:border-brand disabled:opacity-40">
                <Play size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {more > 0 && <p className="mt-1 text-xs text-muted">{t('dashboard.deadlines.more', { value: more })}</p>}
    </WidgetCard>
  );
}

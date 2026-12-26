import { useEffect, useState } from 'react';
import { BellRing, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { playBeep, unlockAudio } from '../../../utils/sound';
import { MAX_MINUTES, MIN_MINUTES } from '../hooks/usePomodoro';
import { computeStats, formatMinutes } from '../studyUtils';

const MODES = ['focus', 'short', 'long'];
const MODE_COLOR = {
  focus: 'text-brand',
  short: 'text-emerald-500',
  long: 'text-sky-500',
};

const RADIUS = 90;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// Поле длительности с черновиком: можно стереть цифры и ввести новые, значение применяется при потере фокуса.
function DurationInput({ id, value, disabled, onCommit }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  const commit = () => {
    const n = parseInt(draft, 10);
    if (Number.isFinite(n)) onCommit(n);
    else setDraft(String(value));
  };

  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      min={MIN_MINUTES}
      max={MAX_MINUTES}
      value={draft}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className="h-10 w-full rounded-xl border border-line bg-app px-3 text-sm tabular-nums focus:border-brand disabled:cursor-not-allowed disabled:opacity-50"
    />
  );
}

export default function PomodoroTimer({ pomodoro, tasks }) {
  const { t } = useTranslation();
  const {
    settings, mode, status, remaining, total, taskId, sessions,
    start, pause, reset, switchMode, setTaskId, setDuration, setSound,
  } = pomodoro;

  const running = status === 'running';
  const idle = status === 'idle';
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const progress = total > 0 ? remaining / total : 0;

  const availableTasks = tasks.filter((x) => x.status === 'todo' || x.status === 'inProgress');
  const selectedExists = availableTasks.some((x) => x.id === taskId);
  const stats = computeStats(pomodoro.sessions);
  const maxDayMinutes = Math.max(1, ...stats.days.map((d) => d.minutes));
  const weekdayNames = t('common.weekdaysShort', { returnObjects: true });
  const weekday = (date) => (Array.isArray(weekdayNames) ? weekdayNames[(date.getDay() + 6) % 7] : '');

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      {/* Таймер */}
      <section className="card p-5 sm:p-6 lg:col-span-3">
        <div role="tablist" aria-label={t('study.pomodoro.modeLabel')} className="grid grid-cols-3 gap-1 rounded-xl bg-subtle p-1">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={`min-w-0 rounded-lg px-2 py-2 text-xs font-medium leading-tight transition sm:text-sm ${
                mode === m ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {t(`study.pomodoro.modes.${m}`)}
            </button>
          ))}
        </div>

        <div className="relative mx-auto my-6 aspect-square w-full max-w-[280px]">
          <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="100" cy="100" r={RADIUS} fill="none" strokeWidth="10" className="stroke-line" />
            <circle
              cx="100"
              cy="100"
              r={RADIUS}
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
              className={`stroke-current transition-[stroke-dashoffset] duration-300 ease-linear ${MODE_COLOR[mode]}`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className="text-6xl font-bold tabular-nums tracking-tight sm:text-7xl"
              role="timer"
              aria-live="off"
              aria-label={`${mm}:${ss}`}
            >
              {mm}:{ss}
            </span>
            <span className="mt-1 text-sm text-muted">{t(`study.pomodoro.modes.${mode}`)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {running ? (
            <button
              type="button"
              onClick={pause}
              className="inline-flex min-w-[140px] items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:opacity-90 dark:text-stone-900"
            >
              <Pause size={18} aria-hidden="true" />
              {t('study.pomodoro.pause')}
            </button>
          ) : (
            <button
              type="button"
              onClick={start}
              className="inline-flex min-w-[140px] items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:opacity-90 dark:text-stone-900"
            >
              <Play size={18} aria-hidden="true" />
              {idle ? t('study.pomodoro.start') : t('study.pomodoro.resume')}
            </button>
          )}
          <button
            type="button"
            onClick={reset}
            disabled={idle}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-line px-5 py-3 text-sm font-medium text-muted transition hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw size={16} aria-hidden="true" />
            {t('study.pomodoro.reset')}
          </button>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <label htmlFor="pomo-task" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
            {t('study.pomodoro.linkedTask')}
          </label>
          <select
            id="pomo-task"
            value={selectedExists ? taskId : ''}
            onChange={(e) => setTaskId(e.target.value)}
            className="h-10 w-full rounded-xl border border-line bg-app px-3 text-sm focus:border-brand"
          >
            <option value="">{t('study.pomodoro.noTask')}</option>
            {availableTasks.map((task) => (
              <option key={task.id} value={task.id}>{task.title}</option>
            ))}
          </select>
        </div>
      </section>

      {/* Настройки и статистика */}
      <div className="space-y-6 lg:col-span-2">
        <section className="card p-5 sm:p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{t('study.pomodoro.settings')}</h3>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {MODES.map((m) => (
              <div key={m} className="min-w-0">
                <label htmlFor={`dur-${m}`} className="mb-1.5 block text-xs leading-tight text-muted">
                  {t(`study.pomodoro.modes.${m}`)}
                </label>
                <DurationInput
                  id={`dur-${m}`}
                  value={settings[m]}
                  disabled={!idle}
                  onCommit={(v) => setDuration(m, v)}
                />
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            {idle ? t('study.pomodoro.minutesHint') : t('study.pomodoro.lockedHint')}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={settings.sound}
              onClick={() => setSound(!settings.sound)}
              className="inline-flex items-center gap-2 text-sm"
            >
              {settings.sound ? (
                <Volume2 size={18} className="text-brand" aria-hidden="true" />
              ) : (
                <VolumeX size={18} className="text-muted" aria-hidden="true" />
              )}
              <span>{t('study.pomodoro.sound')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                playBeep();
              }}
              className="text-xs font-medium text-brand hover:underline"
            >
              {t('study.pomodoro.testSound')}
            </button>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{t('study.pomodoro.stats')}</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[
              { key: 'today', data: stats.today },
              { key: 'week', data: stats.week },
            ].map(({ key, data }) => (
              <div key={key} className="rounded-xl bg-subtle p-3">
                <p className="text-xs text-muted">{t(`study.pomodoro.${key}`)}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{data.count}</p>
                <p className="text-xs text-muted">{t('study.pomodoro.sessions')}</p>
                <p className="mt-1 text-sm font-medium tabular-nums">{formatMinutes(t, data.minutes)}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex h-24 items-end gap-1.5" role="img" aria-label={t('study.pomodoro.weekChart')}>
            {stats.days.map((d) => (
              <div key={d.date.toISOString()} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <div
                  title={`${weekday(d.date)}: ${formatMinutes(t, d.minutes)}`}
                  className={`w-full rounded-t-md ${d.isToday ? 'bg-brand' : 'bg-brand/40'}`}
                  style={{ height: `${Math.max(d.minutes > 0 ? 8 : 3, (d.minutes / maxDayMinutes) * 100)}%`, opacity: d.minutes > 0 ? 1 : 0.35 }}
                />
                <span className={`text-[10px] uppercase ${d.isToday ? 'font-semibold text-ink' : 'text-muted'}`}>
                  {weekday(d.date)}
                </span>
              </div>
            ))}
          </div>
          {sessions.length === 0 && <p className="mt-3 text-xs text-muted">{t('study.pomodoro.noSessions')}</p>}
        </section>
      </div>
    </div>
  );
}

export function FinishedBanner({ finished, onDismiss }) {
  const { t } = useTranslation();
  if (!finished) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-3 rounded-2xl border border-brand bg-brand-soft p-4 text-brand-ink animate-fade-in"
    >
      <BellRing size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="break-words font-semibold">
          {finished.mode === 'focus' ? t('study.pomodoro.finishedFocus') : t('study.pomodoro.finishedBreak')}
        </p>
        <p className="mt-0.5 break-words text-sm opacity-90">
          {t('study.pomodoro.nextUp', { mode: t(`study.pomodoro.modes.${finished.next}`) })}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t('study.common.close')}
        className="shrink-0 rounded-lg p-1 hover:bg-card/50"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

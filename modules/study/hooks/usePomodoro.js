import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalStorageState } from '../../../hooks/useLocalStorageState';
import { playBeep, unlockAudio } from '../../../utils/sound';
import { uid } from '../../../utils/id';

export const DEFAULT_SETTINGS = { focus: 25, short: 5, long: 15, sound: true };
export const MIN_MINUTES = 1;
export const MAX_MINUTES = 180;
const LONG_BREAK_EVERY = 4;
const MAX_SESSIONS_KEPT = 1000;

const IDLE_TIMER = { mode: 'focus', status: 'idle', endAt: null, remaining: null, taskId: '' };

const clampMinutes = (value, fallback) => {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, n));
};

function isSameDay(iso, ref) {
  const d = new Date(iso);
  return (
    d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate()
  );
}

// Состояние таймера живёт в контейнере модуля и в localStorage:
// переключение вкладок и перезагрузка страницы не сбрасывают запущенный таймер.
export function usePomodoro() {
  const [rawSettings, setRawSettings] = useLocalStorageState('studentos-pomo-settings', DEFAULT_SETTINGS);
  const [timer, setTimer] = useLocalStorageState('studentos-pomo-timer', IDLE_TIMER);
  const [sessions, setSessions] = useLocalStorageState('studentos-pomo-sessions', []);
  const [now, setNow] = useState(() => Date.now());
  const [finished, setFinished] = useState(null);

  const settings = {
    focus: clampMinutes(rawSettings?.focus, DEFAULT_SETTINGS.focus),
    short: clampMinutes(rawSettings?.short, DEFAULT_SETTINGS.short),
    long: clampMinutes(rawSettings?.long, DEFAULT_SETTINGS.long),
    sound: rawSettings?.sound !== false,
  };
  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const mode = ['focus', 'short', 'long'].includes(timer?.mode) ? timer.mode : 'focus';
  const status = ['idle', 'running', 'paused'].includes(timer?.status) ? timer.status : 'idle';
  const taskId = typeof timer?.taskId === 'string' ? timer.taskId : '';

  const total = settings[mode] * 60;
  let remaining = total;
  if (status === 'paused') remaining = Math.min(total, Math.max(0, Number(timer.remaining) || total));
  if (status === 'running') remaining = Math.max(0, Math.ceil((Number(timer.endAt) - now) / 1000));

  // Свежие значения для колбэков без устаревших замыканий.
  const live = useRef({});
  live.current = { settings, mode, status, remaining, total, taskId, timer, sessions: safeSessions };
  const completedFor = useRef(null);

  const complete = useCallback(() => {
    const { settings: cfg, mode: curMode, taskId: curTask, sessions: list } = live.current;
    let nextMode = 'focus';
    if (curMode === 'focus') {
      const entry = { id: uid(), endedAt: new Date().toISOString(), minutes: cfg.focus, taskId: curTask };
      const today = new Date();
      const doneToday = list.filter((s) => isSameDay(s.endedAt, today)).length + 1;
      nextMode = doneToday % LONG_BREAK_EVERY === 0 ? 'long' : 'short';
      setSessions((prev) => [...(Array.isArray(prev) ? prev : []), entry].slice(-MAX_SESSIONS_KEPT));
    }
    setTimer({ mode: nextMode, status: 'idle', endAt: null, remaining: null, taskId: curTask });
    setFinished({ mode: curMode, next: nextMode, at: Date.now() });
    if (cfg.sound) playBeep();
  }, [setSessions, setTimer]);

  // Тик раз в 250 мс, пока таймер идёт.
  useEffect(() => {
    if (status !== 'running') return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [status]);

  // Завершение (в том числе если время истекло, пока страница была закрыта).
  useEffect(() => {
    if (status !== 'running' || remaining > 0) return;
    if (completedFor.current === timer.endAt) return;
    completedFor.current = timer.endAt;
    complete();
  }, [status, remaining, timer.endAt, complete]);

  // Оставшееся время во вкладке браузера.
  useEffect(() => {
    if (status !== 'running') return undefined;
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    document.title = `${mm}:${ss} · StudentOS`;
    return () => {
      document.title = 'StudentOS';
    };
  }, [status, remaining]);

  const start = useCallback(() => {
    unlockAudio();
    const { status: st, remaining: rem, total: tot } = live.current;
    const seconds = st === 'paused' ? rem : tot;
    const startedAt = Date.now();
    setNow(startedAt);
    setFinished(null);
    setTimer((prev) => ({ ...prev, status: 'running', endAt: startedAt + seconds * 1000, remaining: null }));
  }, [setTimer]);

  const pause = useCallback(() => {
    const { remaining: rem } = live.current;
    setTimer((prev) => ({ ...prev, status: 'paused', endAt: null, remaining: rem }));
  }, [setTimer]);

  const reset = useCallback(() => {
    setTimer((prev) => ({ ...prev, status: 'idle', endAt: null, remaining: null }));
  }, [setTimer]);

  const switchMode = useCallback(
    (next) => {
      setFinished(null);
      setTimer((prev) => ({ ...prev, mode: next, status: 'idle', endAt: null, remaining: null }));
    },
    [setTimer],
  );

  const setTaskId = useCallback((id) => setTimer((prev) => ({ ...prev, taskId: id })), [setTimer]);

  const setDuration = useCallback(
    (key, minutes) => setRawSettings((prev) => ({ ...DEFAULT_SETTINGS, ...prev, [key]: clampMinutes(minutes, DEFAULT_SETTINGS[key]) })),
    [setRawSettings],
  );

  const setSound = useCallback(
    (enabled) => setRawSettings((prev) => ({ ...DEFAULT_SETTINGS, ...prev, sound: enabled })),
    [setRawSettings],
  );

  // Быстрый старт фокуса с дашборда. Уже идущий таймер не перезапускаем.
  const startFocus = useCallback(
    (nextTask) => {
      const { status: st, mode: curMode, taskId: curTask, settings: cfg } = live.current;
      if (st === 'running') return;
      const id = nextTask ?? curTask;
      if (st === 'paused' && curMode === 'focus' && id === curTask) {
        start();
        return;
      }
      unlockAudio();
      const startedAt = Date.now();
      setNow(startedAt);
      setFinished(null);
      setTimer({ mode: 'focus', status: 'running', endAt: startedAt + cfg.focus * 60000, remaining: null, taskId: id });
    },
    [setTimer, start],
  );

  const dismissFinished = useCallback(() => setFinished(null), []);

  return {
    settings,
    mode,
    status,
    remaining,
    total,
    taskId,
    sessions: safeSessions,
    finished,
    start,
    startFocus,
    pause,
    reset,
    switchMode,
    setTaskId,
    setDuration,
    setSound,
    dismissFinished,
  };
}

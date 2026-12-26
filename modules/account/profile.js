import { useCallback, useEffect, useState } from 'react';
import { DATA_EVENT, getStorage, setStorage, subscribeStorage } from '../../utils/storage';

export const PROFILE_KEY = 'studentos-profile';
export const DEFAULT_FOCUS_GOAL = 100;
const LIMITS = { name: 40, university: 80, group: 30, goal: 120 };

// Убираем управляющие символы и лишние пробелы, ограничиваем длину. HTML экранирует сам React.
const clean = (value, max) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function sanitizeProfile(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const goal = Math.round(Number(source.focusGoal));
  return {
    ...Object.fromEntries(Object.entries(LIMITS).map(([k, max]) => [k, clean(source[k], max)])),
    focusGoal: Number.isFinite(goal) && goal > 0 ? Math.min(720, Math.max(10, goal)) : DEFAULT_FOCUS_GOAL,
  };
}

export function readProfile() {
  try {
    return sanitizeProfile(JSON.parse(getStorage(PROFILE_KEY, '{}')));
  } catch {
    return sanitizeProfile(null);
  }
}

export const writeProfile = (profile) => setStorage(PROFILE_KEY, JSON.stringify(sanitizeProfile(profile)));

export function useProfile() {
  const [profile, setProfile] = useState(readProfile);
  useEffect(() => {
    const refresh = () => setProfile(readProfile());
    const unsubscribe = subscribeStorage((key) => key === PROFILE_KEY && queueMicrotask(refresh));
    window.addEventListener(DATA_EVENT, refresh);
    return () => {
      unsubscribe();
      window.removeEventListener(DATA_EVENT, refresh);
    };
  }, []);
  const save = useCallback((next) => writeProfile(next), []);
  return [profile, save];
}

import { useCallback, useState } from 'react';
import { getStorage, setStorage } from '../utils/storage';

// Состояние, синхронизированное с localStorage (JSON).
// `initial` может быть значением или функцией-инициализатором (вызывается один раз).
export function useLocalStorageState(key, initial) {
  const [value, setValue] = useState(() => {
    const raw = getStorage(key);
    if (raw !== null) {
      try {
        return JSON.parse(raw);
      } catch {
        /* повреждённые данные — используем значение по умолчанию */
      }
    }
    return typeof initial === 'function' ? initial() : initial;
  });

  const set = useCallback(
    (next) => {
      setValue((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        setStorage(key, JSON.stringify(resolved));
        return resolved;
      });
    },
    [key],
  );

  return [value, set];
}

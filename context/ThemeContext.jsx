import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { getStorage, setStorage } from '../utils/storage';

export const THEME_STORAGE_KEY = 'studentos-theme';

export const ThemeContext = createContext({
  theme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
});

function getInitialTheme() {
  const saved = getStorage(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  // Первый вход — берём системную тему.
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#191715' : '#F6F1E7');
  }, [theme]);

  const setTheme = useCallback((next) => {
    setThemeState(next);
    setStorage(THEME_STORAGE_KEY, next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      setStorage(THEME_STORAGE_KEY, next);
      return next;
    });
  }, []);

  // Пока пользователь не выбирал тему вручную — следуем за системной.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const onChange = (e) => {
      if (!getStorage(THEME_STORAGE_KEY)) setThemeState(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, setTheme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

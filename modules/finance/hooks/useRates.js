import { useCallback, useEffect, useMemo, useState } from 'react';
import { todayISO } from '../../../utils/date';
import { getStorage } from '../../../utils/storage';
import { FX_CACHE_KEY, convert, fetchRates, quoteFor, sanitizeCache } from '../rates';

function readCache() {
  try {
    return sanitizeCache(JSON.parse(getStorage(FX_CACHE_KEY)));
  } catch {
    return sanitizeCache(null);
  }
}

/** Курс на сегодня: запрос не чаще раза в сутки (или по кнопке), смена даты отслеживается без перезагрузки. */
export function useRates(live = true) {
  const [today, setToday] = useState(todayISO);
  const [cache, setCache] = useState(readCache);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const tick = () => setToday(todayISO());
    const id = setInterval(tick, 30000);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', tick);
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const date = todayISO();
    const result = await fetchRates(date).catch(() => null);
    const next = result ? { fetchedOn: date, ...result } : { ...readCache(), fetchedOn: date };
    try {
      window.localStorage.setItem(FX_CACHE_KEY, JSON.stringify(next));
    } catch {
      /* кэш не обязателен */
    }
    setCache(sanitizeCache(next));
    setFailed(!result);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (live && readCache().fetchedOn !== today && navigator.onLine) refresh();
  }, [live, today, refresh]);

  const quote = useMemo(() => quoteFor(today, cache, live), [today, cache, live]);
  const exchange = useCallback((amount, from, to) => convert(amount, from, to, quote.today), [quote]);
  return { ...quote, convert: exchange, refresh, loading, failed };
}

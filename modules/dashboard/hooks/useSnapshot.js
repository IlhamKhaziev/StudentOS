import { useCallback, useEffect, useState } from 'react';
import { readSnapshot } from '../dashboardData';
import { DATA_EVENT } from '../../../utils/storage';

// Актуальный срез данных всех модулей. Обновляется при смене `refreshKey`, возврате на вкладку и изменениях в другой вкладке.
export function useSnapshot(refreshKey = 0) {
  const [snapshot, setSnapshot] = useState(readSnapshot);
  const refresh = useCallback(() => setSnapshot(readSnapshot()), []);

  useEffect(() => { refresh(); }, [refreshKey, refresh]);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener(DATA_EVENT, refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(DATA_EVENT, refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  return [snapshot, refresh];
}

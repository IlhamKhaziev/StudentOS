import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const ToastContext = createContext({ toast: () => {} });
export const useToast = () => useContext(ToastContext);

const TONES = {
  success: { icon: CheckCircle2, cls: 'text-emerald-600 dark:text-emerald-400' },
  error: { icon: AlertTriangle, cls: 'text-red-600 dark:text-red-400' },
  info: { icon: Info, cls: 'text-brand' },
};

// Глобальные уведомления о результате действий (импорт/экспорт и т. п.).
export function ToastProvider({ children }) {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback((text, tone = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [...prev.slice(-2), { id, text, tone }]);
    timers.current.set(id, setTimeout(() => dismiss(id), tone === 'error' ? 8000 : 4500));
  }, [dismiss]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[70] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-4 sm:items-end" aria-live="polite">
        {items.map((it) => {
          const { icon: Icon, cls } = TONES[it.tone] || TONES.info;
          return (
            <div key={it.id} role={it.tone === 'error' ? 'alert' : 'status'} className="surface-raised pointer-events-auto flex w-full max-w-sm animate-toast-in items-start gap-3 px-4 py-3 text-sm">
              <Icon size={18} className={`mt-0.5 shrink-0 ${cls}`} aria-hidden="true" />
              <p className="min-w-0 flex-1 break-words">{it.text}</p>
              <button type="button" onClick={() => dismiss(it.id)} aria-label={t('study.common.close')} className="shrink-0 rounded-md p-0.5 text-muted hover:text-ink"><X size={16} aria-hidden="true" /></button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

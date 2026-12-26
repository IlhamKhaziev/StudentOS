import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, CalendarClock, CheckCheck, Repeat } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSnapshot } from '../../modules/dashboard/hooks/useSnapshot';
import { buildNotifications } from '../../modules/dashboard/dashboardData';
import { formatMoney } from '../../modules/finance/financeUtils';
import { getStorage, setStorage } from '../../utils/storage';
import { todayISO } from '../../utils/date';

const READ_KEY = 'studentos-notifications-read';
const SEVERITY = {
  danger: 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300',
  warn: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  info: 'bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
};

function loadRead() {
  try {
    const list = JSON.parse(getStorage(READ_KEY, '[]'));
    // Ключ содержит дату: прочитанное «сбрасывается» на следующий день.
    return new Set(Array.isArray(list) ? list.filter((k) => typeof k === 'string' && k.endsWith(`:${todayISO()}`)) : []);
  } catch {
    return new Set();
  }
}

export default function NotificationsPopover() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState(loadRead);
  const [snap] = useSnapshot(`${pathname}:${open}`);
  const wrapRef = useRef(null);

  const items = useMemo(() => buildNotifications(snap), [snap]);
  const unread = items.filter((n) => !read.has(n.key)).length;

  const persist = useCallback((next) => { setRead(next); setStorage(READ_KEY, JSON.stringify([...next])); }, []);
  const markRead = (keys) => persist(new Set([...read, ...keys]));

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const meta = (n) => {
    switch (n.kind) {
      case 'taskOverdue': return t('notifications.meta.taskOverdue', { value: -n.days });
      case 'taskToday': return t('notifications.meta.taskToday');
      case 'taskTomorrow': return t('notifications.meta.taskTomorrow');
      default: {
        const when = n.days < 0 ? t('notifications.meta.subOverdue', { value: -n.days }) : n.days === 0 ? t('notifications.meta.subToday') : t('notifications.meta.subSoon', { value: n.days });
        return `${when} · ${formatMoney(n.amount, snap.finance.currency, i18n.resolvedLanguage)}`;
      }
    }
  };

  const openItem = (n) => {
    markRead([n.key]);
    setOpen(false);
    navigate(n.route, { state: { from: 'notifications' } });
  };

  return (
    <div ref={wrapRef} className="shrink-0">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="dialog" aria-expanded={open} aria-controls="notifications-panel"
        aria-label={unread > 0 ? t('notifications.openWithCount', { value: unread }) : t('notifications.open')} title={t('notifications.title')}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-card text-muted hover:text-ink">
        <Bell size={18} aria-hidden="true" />
        {unread > 0 && <span data-testid="notif-badge" className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div id="notifications-panel" role="dialog" aria-label={t('notifications.title')}
          className="fixed inset-x-3 top-[4.25rem] surface-raised z-50 max-h-[70vh] origin-top-right animate-pop-in overflow-hidden sm:absolute sm:inset-x-auto sm:right-6 sm:w-96">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold">{t('notifications.title')}</h2>
            {unread > 0 && (
              <button type="button" onClick={() => markRead(items.map((n) => n.key))} className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
                <CheckCheck size={14} aria-hidden="true" />{t('notifications.markAll')}
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">{t('notifications.empty')}</p>
          ) : (
            <ul className="max-h-[calc(70vh-3rem)] divide-y divide-line overflow-y-auto">
              {items.map((n) => {
                const Icon = n.kind === 'subDue' ? Repeat : n.severity === 'danger' ? AlertTriangle : CalendarClock;
                const isRead = read.has(n.key);
                return (
                  <li key={n.key}>
                    <button type="button" onClick={() => openItem(n)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-subtle">
                      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${SEVERITY[n.severity]}`}><Icon size={16} aria-hidden="true" /></span>
                      <span className="min-w-0 flex-1">
                        <span className={`block break-words text-sm ${isRead ? 'text-muted' : 'font-medium'}`}>{n.title}</span>
                        <span className="block text-xs text-muted">{meta(n)}</span>
                      </span>
                      {!isRead && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand" aria-label={t('notifications.unread')} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

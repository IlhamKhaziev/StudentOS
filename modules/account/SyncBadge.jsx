import { AlertTriangle, CheckCircle2, CloudOff, HardDrive, HelpCircle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export const SYNC_VIEW = {
  local: { icon: HardDrive, text: 'text-muted', dot: 'bg-stone-400' },
  syncing: { icon: RefreshCw, text: 'text-sky-600 dark:text-sky-400', dot: 'bg-sky-500' },
  saved: { icon: CheckCircle2, text: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
  offline: { icon: CloudOff, text: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
  error: { icon: AlertTriangle, text: 'text-red-600 dark:text-red-400', dot: 'bg-red-500' },
  choice: { icon: HelpCircle, text: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
};

export default function SyncBadge({ status }) {
  const { t } = useTranslation();
  const { icon: Icon, text } = SYNC_VIEW[status] || SYNC_VIEW.local;
  return (
    <span role="status" data-testid="sync-status" data-status={status} className={`inline-flex items-center gap-1.5 text-sm font-medium ${text}`}>
      <Icon size={16} className={`shrink-0 ${status === 'syncing' ? 'animate-spin' : ''}`} aria-hidden="true" />
      {t(`account.sync.${status}`)}
    </span>
  );
}

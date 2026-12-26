import { UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccount } from './AccountProvider';
import { useProfile } from './profile';
import { SYNC_VIEW } from './SyncBadge';

// Кнопка в шапке: инициал пользователя и цветная точка статуса синхронизации.
export default function AccountButton() {
  const { t } = useTranslation();
  const { openAccount, sync, user } = useAccount();
  const [profile] = useProfile();
  const initial = Array.from(profile.name || user?.email || '')[0];
  const label = `${t('account.title')}: ${t(`account.sync.${sync.status}`)}`;

  return (
    <button type="button" onClick={openAccount} aria-label={label} title={label} data-testid="account-button"
      className="relative hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-muted hover:text-ink sm:flex">
      {initial ? <span className="text-sm font-bold uppercase text-brand">{initial}</span> : <UserRound size={18} aria-hidden="true" />}
      <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-app ${(SYNC_VIEW[sync.status] || SYNC_VIEW.local).dot}`} aria-hidden="true" />
    </button>
  );
}

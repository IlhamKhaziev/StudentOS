import { useEffect, useState } from 'react';
import { DatabaseBackup, LogOut, RefreshCw, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { useToast } from '../../components/ui/ToastProvider';
import { useAccount } from './AccountProvider';
import { useProfile } from './profile';
import AuthForm from './AuthForm';
import SyncBadge from './SyncBadge';
import { field, primary, secondary } from './ui';

const TEXT_FIELDS = [
  { id: 'name', max: 40, autoComplete: 'name' },
  { id: 'university', max: 80, autoComplete: 'organization' },
  { id: 'group', max: 30, autoComplete: 'off' },
  { id: 'goal', max: 120, autoComplete: 'off' },
];

function ProfileForm() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [profile, save] = useProfile();
  const [draft, setDraft] = useState(profile);
  const [dirty, setDirty] = useState(false);

  // Профиль мог прийти из облака, пока окно открыто.
  useEffect(() => {
    if (!dirty) setDraft(profile);
  }, [profile, dirty]);

  const set = (key) => (e) => {
    setDirty(true);
    setDraft((prev) => ({ ...prev, [key]: e.target.value }));
  };
  const onSubmit = (event) => {
    event.preventDefault();
    save(draft);
    setDirty(false);
    toast(t('account.profileSaved'));
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {TEXT_FIELDS.map(({ id, max, autoComplete }) => (
          <label key={id} className="block min-w-0 text-xs font-medium text-muted">{t(`account.fields.${id}`)}
            <input type="text" maxLength={max} autoComplete={autoComplete} value={draft[id]} onChange={set(id)} className={`${field} mt-1 text-ink`} data-testid={`profile-${id}`} />
          </label>
        ))}
        <label className="block min-w-0 text-xs font-medium text-muted">{t('account.fields.focusGoal')}
          <input type="number" min={10} max={720} step={5} inputMode="numeric" value={draft.focusGoal} onChange={set('focusGoal')} className={`${field} mt-1 text-ink`} />
        </label>
      </div>
      <button type="submit" className={primary} data-testid="profile-save"><Save size={16} aria-hidden="true" />{t('account.saveProfile')}</button>
    </form>
  );
}

function CloudSection() {
  const { t } = useTranslation();
  const { authStatus, user, sync, signOut, syncNow, retry } = useAccount();
  const [removeData, setRemoveData] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (authStatus === 'disabled') {
    return (
      <div className="rounded-xl bg-subtle p-3 text-sm" data-testid="firebase-missing">
        <p className="font-medium">{t('account.notConfigured')}</p>
        <p className="mt-1 text-muted">{t('account.notConfiguredHint')}</p>
        <code className="mt-2 block break-all text-xs">.env.example → .env (VITE_FIREBASE_*)</code>
      </div>
    );
  }
  if (authStatus === 'loading') return <p className="text-sm text-muted">{t('common.loading')}</p>;
  if (authStatus === 'error') {
    return (
      <div role="alert" className="text-sm">
        <p className="text-red-600 dark:text-red-400">{t('account.initError')}</p>
        <button type="button" onClick={retry} className={`${secondary} mt-2`}>{t('account.retry')}</button>
      </div>
    );
  }
  if (!user) {
    return (
      <>
        <p className="mb-3 text-sm text-muted">{t('account.guestHint')}</p>
        <AuthForm />
      </>
    );
  }

  const onSignOut = async () => {
    setBusy(true);
    setError('');
    const ok = await signOut({ removeData }).catch(() => false);
    if (!ok) setError(t('account.errors.signOut'));
    setBusy(false);
  };

  const at = sync.lastSyncedAt ? new Date(sync.lastSyncedAt) : null;
  const time = at ? `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}` : '';

  return (
    <div className="space-y-3 text-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-muted">{t('account.fields.email')}</dt><dd className="min-w-0 break-all font-medium" data-testid="account-email">{user.email}</dd>
        <dt className="text-muted">{t('account.method')}</dt><dd className="font-medium">{t(`account.providers.${user.provider}`)}</dd>
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-subtle p-3">
        <div className="min-w-0">
          <SyncBadge status={sync.status} />
          {sync.status === 'error' && <p className="mt-1 text-xs text-muted">{t(`account.syncErrors.${sync.errorCode}`)}</p>}
          {time && <p className="mt-1 text-xs text-muted">{t('account.lastSync', { time })}</p>}
        </div>
        <button type="button" onClick={syncNow} className={secondary}><RefreshCw size={16} aria-hidden="true" />{t('account.syncNow')}</button>
      </div>
      <p className="text-xs text-muted">{t('account.filesLocal')}</p>
      <label className="flex cursor-pointer items-start gap-2">
        <input type="checkbox" checked={removeData} onChange={(e) => setRemoveData(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-brand" />
        <span>{t('account.removeData')}<span className="block text-xs text-muted">{t('account.removeDataHint')}</span></span>
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
      <button type="button" onClick={onSignOut} disabled={busy} className={secondary} data-testid="sign-out"><LogOut size={16} aria-hidden="true" />{t('account.signOut')}</button>
    </div>
  );
}

export default function AccountModal({ onClose, onOpenBackup }) {
  const { t } = useTranslation();
  const heading = 'mb-3 text-sm font-semibold';
  return (
    <Modal title={t('account.title')} onClose={onClose} autoFocus={false} syncSafe>
      <section className="rounded-xl border border-line p-4">
        <h3 className={heading}>{t('account.profile')}</h3>
        <ProfileForm />
      </section>
      <section className="rounded-xl border border-line p-4">
        <h3 className={heading}>{t('account.cloud')}</h3>
        <CloudSection />
      </section>
      <button type="button" onClick={onOpenBackup} className={secondary}><DatabaseBackup size={16} aria-hidden="true" />{t('backup.menu')}</button>
    </Modal>
  );
}

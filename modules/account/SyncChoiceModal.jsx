import { useState } from 'react';
import { Cloud, Combine, Download, Laptop } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { buildBackup, downloadBackup } from '../backup/backupUtils';
import { useAccount } from './AccountProvider';
import { secondary } from './ui';

const OPTIONS = [
  { id: 'cloud', icon: Cloud },
  { id: 'local', icon: Laptop },
  { id: 'merge', icon: Combine },
];

// Данные на устройстве и в облаке расходятся: решает пользователь, молча ничего не перезаписываем.
export default function SyncChoiceModal() {
  const { t } = useTranslation();
  const { conflict, resolveConflict, signOut } = useAccount();
  const [saved, setSaved] = useState(false);

  const onBackup = async () => {
    downloadBackup(await buildBackup({ includeFiles: true }));
    setSaved(true);
  };

  return (
    <Modal title={t('account.choice.title')} onClose={() => signOut()} dismissible={false} autoFocus={false}>
      <p className="text-sm text-muted">{t(conflict.otherOwner ? 'account.choice.otherOwner' : 'account.choice.intro')}</p>
      <div className="space-y-2">
        {OPTIONS.filter((o) => !(conflict.cloudEmpty && o.id === 'merge')).map(({ id, icon: Icon }) => (
          <button key={id} type="button" onClick={() => resolveConflict(id)} data-testid={`choice-${id}`}
            className="card card-lift flex w-full items-start gap-3 p-3 text-left">
            <Icon size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{t(`account.choice.${id}`)}</span>
              <span className="block text-xs text-muted">{t(`account.choice.${id === 'cloud' && conflict.cloudEmpty ? 'cloudEmptyHint' : `${id}Hint`}`)}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onBackup} className={secondary}><Download size={16} aria-hidden="true" />{t(saved ? 'backup.exported' : 'account.choice.backup')}</button>
        <button type="button" onClick={() => signOut()} className={secondary}>{t('account.choice.cancel')}</button>
      </div>
    </Modal>
  );
}

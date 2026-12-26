import { useEffect, useState } from 'react';
import { UserRoundPen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccount } from '../../account/AccountProvider';
import { useProfile } from '../../account/profile';
import { greetingKey } from '../urgent';

// Обновляется раз в 30 секунд, чтобы приветствие и дата менялись без перезагрузки.
function useNow(interval = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), interval);
    return () => clearInterval(id);
  }, [interval]);
  return now;
}

export default function Greeting() {
  const { t } = useTranslation();
  const [profile] = useProfile();
  const { openAccount } = useAccount();
  const now = useNow();
  // Дата — из словарей (в Intl казахский нестабилен).
  const weekdays = t('dashboard.weekdays', { returnObjects: true });
  const months = t('dashboard.months', { returnObjects: true });
  const dateLine = `${weekdays[(now.getDay() + 6) % 7]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
  const part = greetingKey(now.getHours());

  return (
    <header className="border-b border-line pb-4">
      <p className="eyebrow num">{dateLine}</p>
      <h1 className="mt-1 break-words font-serif text-3xl font-bold sm:text-4xl" data-testid="greeting">
        {profile.name ? t(`dashboard.greetingNamed.${part}`, { name: profile.name }) : t(`dashboard.greeting.${part}`)}
      </h1>
      {!profile.name && (
        <button type="button" onClick={openAccount} data-testid="add-name" className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
          <UserRoundPen size={15} className="shrink-0" aria-hidden="true" />{t('dashboard.addName')}
        </button>
      )}
    </header>
  );
}

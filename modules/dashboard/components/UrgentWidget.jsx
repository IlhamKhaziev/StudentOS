import { CalendarClock, CheckCircle2, Flame, Repeat, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import WidgetCard from './WidgetCard';
import { buildUrgent } from '../urgent';
import { useMoney } from '../../finance/hooks/useMoney';
import { setStorage } from '../../../utils/storage';

const LIMIT = 6;
const ICONS = { task: CalendarClock, sub: Repeat, budget: Wallet };
const LEVELS = {
  danger: 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300',
  warn: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
};

export default function UrgentWidget({ snapshot }) {
  const { t } = useTranslation();
  const money = useMoney(snapshot.finance.currency);
  const items = buildUrgent(snapshot);

  const when = (item) => {
    if (item.days < 0) return t('dashboard.urgent.overdue', { value: -item.days });
    if (item.days === 0) return t('dashboard.urgent.today');
    if (item.days === 1) return t('dashboard.urgent.tomorrow');
    return t('dashboard.urgent.inDays', { value: item.days });
  };
  const view = (item) => {
    if (item.kind === 'task') return { title: item.title || t('dashboard.untitled'), sub: `${t('dashboard.urgent.deadline')} · ${when(item)}` };
    if (item.kind === 'sub') return { title: item.title, sub: `${t('dashboard.urgent.payment')} · ${when(item)} · ${money(item.amount)}` };
    return {
      title: t(item.noFunds ? 'dashboard.urgent.noFunds' : item.level === 'danger' ? 'dashboard.urgent.limitExceeded' : 'dashboard.urgent.limitClose'),
      sub: t('dashboard.urgent.spentOf', { spent: money(item.spent), limit: money(item.limit) }),
    };
  };

  return (
    <WidgetCard id="w-urgent" icon={Flame} title={t('dashboard.urgent.title')}
      links={[{ to: '/study', label: t('dashboard.deadlines.open') }, { to: '/finance', label: t('dashboard.finance.open') }]}>
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted">
          <CheckCircle2 size={28} className="text-emerald-500" aria-hidden="true" />{t('dashboard.urgent.empty')}
        </div>
      ) : (
        <ul className="space-y-1">
          {items.slice(0, LIMIT).map((item) => {
            const Icon = ICONS[item.kind];
            const { title, sub } = view(item);
            return (
              <li key={item.key}>
                <Link to={item.to} onClick={() => setStorage(item.tab[0], JSON.stringify(item.tab[1]))} data-testid={`urgent-${item.kind}`}
                  className="flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-subtle">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${LEVELS[item.level]}`}><Icon size={16} aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-medium">{title}</span>
                    <span className="block break-words text-xs tabular-nums text-muted">{sub}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {items.length > LIMIT && <p className="mt-2 text-xs text-muted">{t('dashboard.urgent.more', { value: items.length - LIMIT })}</p>}
    </WidgetCard>
  );
}

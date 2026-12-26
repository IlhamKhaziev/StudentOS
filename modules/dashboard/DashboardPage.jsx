import { BookPlus, FilePlus2, FileText, ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { runCommand } from '../../utils/commands';
import { setStorage } from '../../utils/storage';
import { useTranslation } from 'react-i18next';
import { useSnapshot } from './hooks/useSnapshot';
import Greeting from './components/Greeting';
import UrgentWidget from './components/UrgentWidget';
import FocusTodayWidget from './components/FocusTodayWidget';
import DeadlinesWidget from './components/DeadlinesWidget';
import FinanceWidget from './components/FinanceWidget';
import RecentFilesWidget from './components/RecentFilesWidget';
import CareerFocusWidget from './components/CareerFocusWidget';

const ACTIONS = [
  { id: 'task', to: '/study', icon: BookPlus, tab: ['studentos-study-tab', 'kanban'], command: 'new' },
  { id: 'transaction', to: '/finance', icon: ReceiptText, tab: ['studentos-finance-tab', 'overview'], command: 'new' },
  { id: 'file', to: '/files', icon: FilePlus2 },
  { id: 'resume', to: '/career', icon: FileText },
];

export default function DashboardPage() {
  const { t } = useTranslation();
  const [snap, refreshSnap] = useSnapshot();
  return (
    <div className="mx-auto max-w-7xl animate-fade-in space-y-5">
      <Greeting />

      <nav aria-label={t('dashboard.actions.label')} className="flex flex-wrap items-center gap-2">
        <span className="eyebrow mr-1">{t('dashboard.actions.label')}</span>
        {ACTIONS.map(({ id, to, icon: Icon, tab, command }) => (
          <Link key={id} to={to} onClick={() => { if (tab) setStorage(tab[0], JSON.stringify(tab[1])); if (command) runCommand(command); }} className="inline-flex min-w-0 items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium hover:border-brand hover:text-brand">
            <Icon size={15} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{t(`dashboard.actions.${id}`)}</span>
          </Link>
        ))}
      </nav>

      {/* Главное — «Что горит» и «Сегодня в фокусе»; остальное — вторым рядом */}
      <div className="stagger grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7"><UrgentWidget snapshot={snap} /></div>
        <div className="min-w-0 lg:col-span-5"><FocusTodayWidget tasks={snap.tasks} sessions={snap.sessions} /></div>
        <div className="min-w-0 lg:col-span-5"><FinanceWidget transactions={snap.transactions} goals={snap.goals} subscriptions={snap.subscriptions} settings={snap.finance} onAdded={refreshSnap} /></div>
        <div className="min-w-0 lg:col-span-7"><DeadlinesWidget tasks={snap.tasks} /></div>
        <div className="min-w-0 lg:col-span-6"><RecentFilesWidget files={snap.files} notes={snap.notes} folders={snap.folders} /></div>
        <div className="min-w-0 lg:col-span-6"><CareerFocusWidget resume={snap.resume} applications={snap.applications} sessions={snap.sessions} /></div>
      </div>
    </div>
  );
}

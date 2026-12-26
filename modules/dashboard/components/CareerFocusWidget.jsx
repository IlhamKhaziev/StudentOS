import { Briefcase, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import WidgetCard from './WidgetCard';
import { getCompleteness } from '../../career/careerUtils';
import { computeStats, formatMinutes } from '../../study/studyUtils';

const ACTIVE = ['applied', 'test', 'interview'];

export default function CareerFocusWidget({ resume, applications, sessions }) {
  const { t } = useTranslation();
  const { percent, checks } = getCompleteness(resume);
  const missing = checks.filter((c) => !c.done);
  const active = applications.filter((a) => ACTIVE.includes(a.status));
  const week = computeStats(sessions).week;

  return (
    <WidgetCard id="w-career" icon={Briefcase} title={t('dashboard.career.title')} links={[{ to: '/career', label: t('dashboard.career.openResume') }, { to: '/study', label: t('dashboard.career.openStudy') }]}>
      <div>
        <div className="flex items-center justify-between text-sm"><span className="font-medium">{t('dashboard.career.resume')}</span><span className="font-semibold text-brand">{percent}%</span></div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={t('dashboard.career.resume')}>
          <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-1 text-xs text-muted">{missing.length === 0 ? t('dashboard.career.resumeDone') : t('dashboard.career.resumeMissing', { items: missing.map((c) => t(`career.completeness.checks.${c.id}`)).join(', ') })}</p>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <div className="min-w-0 rounded-xl bg-subtle p-3">
          <p className="text-xs text-muted">{t('dashboard.career.activeApps')}</p>
          <p className="mt-0.5 text-xl font-semibold">{active.length}</p>
          <p className="mt-0.5 break-words text-xs leading-snug text-muted">{ACTIVE.map((s) => `${t(`career.statuses.${s}`)}: ${active.filter((a) => a.status === s).length}`).join(' · ')}</p>
        </div>
        <div className="min-w-0 rounded-xl bg-subtle p-3">
          <p className="flex items-center gap-1 text-xs text-muted"><Timer size={12} aria-hidden="true" />{t('dashboard.career.focusWeek')}</p>
          <p className="mt-0.5 text-xl font-semibold">{formatMinutes(t, week.minutes)}</p>
          <p className="mt-0.5 text-xs text-muted">{t('dashboard.career.sessions', { value: week.count })}</p>
        </div>
      </div>
    </WidgetCard>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, ClipboardList, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocalStorageState } from '../../hooks/useLocalStorageState';
import ResumeBuilderTab from './components/ResumeBuilderTab';
import ApplicationsTab from './components/ApplicationsTab';
import CertificatesTab from './components/CertificatesTab';
import { getDefaultApplications, getDefaultResume } from './careerDefaults';
import { sanitizeApplications, sanitizeCertificates, sanitizeResume } from './careerUtils';

const TABS = [
  { id: 'resume', icon: FileText },
  { id: 'certificates', icon: Award },
  { id: 'applications', icon: ClipboardList },
];

export default function CareerPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useLocalStorageState('studentos-career-tab', 'resume');
  const [rawResume, setResume] = useLocalStorageState('studentos-career-resume', getDefaultResume);
  const [rawApps, setApplications] = useLocalStorageState('studentos-career-applications', getDefaultApplications);
  const [rawCerts, setCertificates] = useLocalStorageState('studentos-career-certificates', []);
  const certificates = useMemo(() => sanitizeCertificates(rawCerts), [rawCerts]);
  const updateCerts = useCallback((next) => setCertificates((prev) => {
    const safe = sanitizeCertificates(prev);
    return typeof next === 'function' ? next(safe) : next;
  }), [setCertificates]);
  const resume = useMemo(() => sanitizeResume(rawResume, getDefaultResume()), [rawResume]);
  const applications = useMemo(() => sanitizeApplications(rawApps), [rawApps]);
  // Любое изменение идёт через очистку предыдущего состояния: повреждённые данные не роняют форму.
  const updateResume = useCallback((next) => setResume((prev) => {
    const safe = sanitizeResume(prev, getDefaultResume());
    return typeof next === 'function' ? next(safe) : next;
  }), [setResume]);
  const [notice, setNotice] = useState('');
  const timer = useRef(null);

  // Демо-данные сохраняем сразу, чтобы id записей не менялись между открытиями.
  useEffect(() => {
    setResume((x) => x);
    setApplications((x) => x);
  }, [setResume, setApplications]);

  const notify = useCallback((text) => {
    setNotice(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(''), 4000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const active = TABS.some((x) => x.id === tab) ? tab : 'resume';

  return (
    <div className="mx-auto max-w-7xl animate-fade-in space-y-5">
      <header>
        <h1 className="page-title">{t('career.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('career.subtitle')}</p>
      </header>

      {notice && <p role="status" className="rounded-xl border border-brand/30 bg-brand-soft px-4 py-2.5 text-sm font-medium text-brand-ink">{notice}</p>}

      <div role="tablist" aria-label={t('career.tabs.label')} className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(({ id, icon: Icon }) => (
          <button key={id} type="button" role="tab" id={`career-tab-${id}`} aria-selected={active === id} aria-controls={`career-panel-${id}`} onClick={() => setTab(id)}
            className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${active === id ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}>
            <Icon size={16} aria-hidden="true" />{t(`career.tabs.${id}`)}
            {id === 'certificates' && <span className="rounded-full bg-subtle px-1.5 text-xs text-ink">{certificates.length}</span>}
            {id === 'applications' && <span className="rounded-full bg-subtle px-1.5 text-xs text-ink">{applications.length}</span>}
          </button>
        ))}
      </div>

      <div key={active} className="animate-fade-in" role="tabpanel" id={`career-panel-${active}`} aria-labelledby={`career-tab-${active}`}>
        {active === 'resume' && <ResumeBuilderTab resume={resume} setResume={updateResume} certificates={certificates} setCertificates={updateCerts} goCertificates={() => setTab('certificates')} notify={notify} />}
        {active === 'certificates' && <CertificatesTab certificates={certificates} setCertificates={updateCerts} notify={notify} />}
        {active === 'applications' && <ApplicationsTab applications={applications} setApplications={setApplications} />}
      </div>
    </div>
  );
}

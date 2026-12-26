import { CheckCircle2, Hammer } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// Универсальная страница-заглушка модуля. Все тексты — из словарей (modules.<id>.*).
export default function ModulePlaceholder({ moduleId, icon: Icon }) {
  const { t } = useTranslation();
  const features = t(`modules.${moduleId}.features`, { returnObjects: true });
  const list = Array.isArray(features) ? features : [];

  return (
    <div className="mx-auto max-w-4xl animate-fade-in space-y-6">
      <section className="card p-5 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <Icon size={28} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="break-words text-2xl font-bold tracking-tight">{t(`modules.${moduleId}.title`)}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
              {t(`modules.${moduleId}.description`)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-5">
        <section className="card p-5 sm:p-6 md:col-span-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{t('common.upcoming')}</h3>
          <ul className="mt-4 space-y-3">
            {list.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card flex flex-col p-5 sm:p-6 md:col-span-2">
          <div className="flex items-center gap-2">
            <Hammer size={18} className="shrink-0 text-amber-500" aria-hidden="true" />
            <h3 className="min-w-0 break-words font-semibold">{t('status.title')}</h3>
          </div>
          <span className="mt-3 inline-flex w-fit max-w-full items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            <span className="truncate">{t('status.badge')}</span>
          </span>
          <p className="mt-3 text-sm leading-relaxed text-muted">{t('status.text')}</p>
        </section>
      </div>
    </div>
  );
}

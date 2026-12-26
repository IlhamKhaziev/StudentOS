import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGS } from '../../i18n';

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage;

  return (
    <div
      role="group"
      aria-label={t('header.language')}
      className="inline-flex h-10 shrink-0 items-center rounded-xl border border-line bg-card p-0.5"
    >
      {SUPPORTED_LANGS.map((lng) => {
        const active = current === lng;
        return (
          <button
            key={lng}
            type="button"
            onClick={() => i18n.changeLanguage(lng)}
            aria-pressed={active}
            title={t(`languages.${lng}`)}
            className={`h-full rounded-[10px] px-2 text-xs font-semibold uppercase transition sm:px-2.5 ${
              active ? 'bg-brand text-white dark:text-stone-900' : 'text-muted hover:text-ink'
            }`}
          >
            {lng}
          </button>
        );
      })}
    </div>
  );
}

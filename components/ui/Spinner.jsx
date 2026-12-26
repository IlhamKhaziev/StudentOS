import { useTranslation } from 'react-i18next';

export default function Spinner() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand" />
      <span className="sr-only">{t('common.loading')}</span>
    </div>
  );
}

import { Menu, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { findNavItem } from '../../app/navigation';
import LanguageSwitcher from '../ui/LanguageSwitcher';
import ThemeToggle from '../ui/ThemeToggle';
import NotificationsPopover from './NotificationsPopover';
import { IS_MAC } from './shortcuts';
import AccountButton from '../../modules/account/AccountButton';

export default function Header({ onOpenMobile, onOpenSearch }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const current = findNavItem(pathname);
  const SectionIcon = current.icon;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-line bg-app px-3 sm:gap-3 sm:px-6">
      <button
        type="button"
        onClick={onOpenMobile}
        aria-label={t('nav.open')}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-muted hover:text-ink md:hidden"
      >
        <Menu size={20} aria-hidden="true" />
      </button>

      <span className="hidden h-9 w-9 shrink-0 animate-pop-in items-center justify-center rounded-xl bg-brand-soft text-brand-ink sm:flex" key={current.id}>
        <SectionIcon size={18} aria-hidden="true" />
      </span>
      <div className="flex-1 sm:hidden" />
      <h1 className="min-w-0 flex-1 truncate font-serif text-lg font-bold max-sm:sr-only" title={t(`nav.${current.id}`)}>
        {t(`nav.${current.id}`)}
      </h1>

      <button
        type="button"
        onClick={onOpenSearch}
        title={t('header.search')}
        aria-label={t('header.search')}
        aria-keyshortcuts="Control+K Meta+K"
        className="hidden h-10 w-48 shrink-0 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm text-muted transition hover:border-brand/40 hover:text-ink lg:flex xl:w-64"
      >
        <Search size={16} className="shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-left">{t('header.search')}</span>
        <kbd className="shrink-0 rounded-md border border-line bg-subtle px-1.5 py-0.5 text-[10px] font-semibold">{IS_MAC ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>
      <button
        type="button"
        onClick={onOpenSearch}
        aria-label={t('header.search')}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-muted hover:text-ink lg:hidden"
      >
        <Search size={18} aria-hidden="true" />
      </button>

      <NotificationsPopover />
      <LanguageSwitcher />
      <ThemeToggle />
      <AccountButton />
    </header>
  );
}

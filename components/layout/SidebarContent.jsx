import { NavLink } from 'react-router-dom';
import { DatabaseBackup, GraduationCap, Keyboard, PanelLeftClose, PanelLeftOpen, UserRound, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NAV_ITEMS } from '../../app/navigation';
import { useAccount } from '../../modules/account/AccountProvider';
import { SYNC_VIEW } from '../../modules/account/SyncBadge';

export default function SidebarContent({ collapsed = false, onToggleCollapse, onNavigate, onClose, onOpenBackup, onOpenShortcuts }) {
  const { t } = useTranslation();
  const { openAccount, sync } = useAccount();

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Логотип */}
      <div className={`flex h-16 shrink-0 items-center border-b border-line ${collapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-logo text-white dark:text-stone-900">
            <GraduationCap size={20} aria-hidden="true" />
          </span>
          {!collapsed && <span className="truncate font-serif text-xl font-bold">{t('app.name')}</span>}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('nav.close')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
          >
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Навигация */}
      <nav aria-label={t('nav.label')} className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
        {NAV_ITEMS.map(({ id, path, icon: Icon, end }) => {
          const label = t(`nav.${id}`);
          return (
            <NavLink
              key={id}
              to={path}
              end={end}
              onClick={onNavigate}
              title={label}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  collapsed ? 'justify-center' : ''
                } ${isActive ? 'row-active' : 'text-muted hover:bg-subtle hover:text-ink'}`
              }
            >
              <Icon size={20} className="shrink-0" aria-hidden="true" />
              {collapsed ? (
                <span className="sr-only">{label}</span>
              ) : (
                <span className="min-w-0 break-words leading-snug">{label}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Данные и горячие клавиши */}
      <div className="shrink-0 space-y-1 border-t border-line p-3">
        {[
          { id: 'account', icon: UserRound, onClick: openAccount, label: t('account.menu'), dot: (SYNC_VIEW[sync.status] || SYNC_VIEW.local).dot },
          { id: 'backup', icon: DatabaseBackup, onClick: onOpenBackup, label: t('backup.menu') },
          { id: 'shortcuts', icon: Keyboard, onClick: onOpenShortcuts, label: t('shortcuts.menu') },
        ].map(({ id, icon: Icon, onClick, label, dot }) => (
          <button key={id} type="button" onClick={onClick} title={label} aria-label={label} data-testid={`menu-${id}`}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-subtle hover:text-ink ${collapsed ? 'justify-center' : ''}`}>
            <Icon size={18} className="shrink-0" aria-hidden="true" />
            {!collapsed && <span className="min-w-0 break-words text-left leading-snug">{label}</span>}
            {dot && <span className={`h-2 w-2 shrink-0 rounded-full ${collapsed ? '-ml-2 self-start' : 'ml-auto'} ${dot}`} aria-hidden="true" />}
          </button>
        ))}
      </div>

      {/* Сворачивание (только десктоп) */}
      {onToggleCollapse && (
        <div className="shrink-0 border-t border-line p-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
            title={collapsed ? t('nav.expand') : t('nav.collapse')}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition hover:bg-subtle hover:text-ink ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen size={20} aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose size={20} className="shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words text-left leading-snug">{t('nav.collapse')}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

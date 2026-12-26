import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Header from './Header';
import Sidebar from './Sidebar';
import GlobalSearchModal from './GlobalSearchModal';
import ShortcutsModal from './ShortcutsModal';
import BackupModal, { RESTORE_FLASH_KEY } from '../../modules/backup/BackupModal';
import { ToastProvider, useToast } from '../ui/ToastProvider';
import { AccountProvider, useAccount } from '../../modules/account/AccountProvider';
import AccountModal from '../../modules/account/AccountModal';
import SyncChoiceModal from '../../modules/account/SyncChoiceModal';
import { findNavItem } from '../../app/navigation';
import { useLocalStorageState } from '../../hooks/useLocalStorageState';
import { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';
import { useTheme } from '../../hooks/useTheme';

// Сообщение о результате восстановления, переживающее перезагрузку страницы.
function RestoreNotice() {
  const { t } = useTranslation();
  const { toast } = useToast();
  useEffect(() => {
    // Отложенный запуск: двойной эффект StrictMode не должен потерять сообщение.
    const timer = setTimeout(() => {
      try {
        const raw = window.sessionStorage.getItem(RESTORE_FLASH_KEY);
        if (!raw) return;
        window.sessionStorage.removeItem(RESTORE_FLASH_KEY);
        const { skippedFiles } = JSON.parse(raw);
        toast(skippedFiles > 0 ? t('backup.restoredPartial', { value: skippedFiles }) : t('backup.restored'));
      } catch {
        /* хранилище сессии недоступно */
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [t, toast]);
  return null;
}

function SyncChoice() {
  const { conflict } = useAccount();
  return conflict ? <SyncChoiceModal /> : null;
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useLocalStorageState('studentos-sidebar-collapsed', false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overlay, setOverlay] = useState(null); // 'search' | 'shortcuts' | 'backup' | 'account' | null
  const [dataVersion, setDataVersion] = useState(0); // растёт, когда данные пришли из облака
  const location = useLocation();
  const navigate = useNavigate();
  const { toggleTheme } = useTheme();
  const { pathname } = location;
  const section = findNavItem(pathname).id;

  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const toggleCollapse = useCallback(() => setCollapsed((v) => !v), [setCollapsed]);
  const closeOverlay = useCallback(() => setOverlay(null), []);
  const open = (name) => { setMobileOpen(false); setOverlay(name); };
  const openAccount = useCallback(() => { setMobileOpen(false); setOverlay('account'); }, []);
  const onRemoteData = useCallback(() => setDataVersion((v) => v + 1), []);
  const toggle = (name) => { setMobileOpen(false); setOverlay((v) => (v === name ? null : name)); };

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useGlobalShortcuts({
    pathname,
    toggleSearch: () => toggle('search'),
    toggleHelp: () => toggle('shortcuts'),
    openBackup: () => open('backup'),
    toggleTheme,
    go: (path) => { setOverlay(null); navigate(path, { state: { from: 'shortcut' } }); },
  });

  return (
    <div className="app-shell flex h-screen overflow-hidden" data-section={section}>
      <ToastProvider>
        <AccountProvider onOpenAccount={openAccount} onRemoteData={onRemoteData}>
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
          mobileOpen={mobileOpen}
          onCloseMobile={closeMobile}
          onOpenBackup={() => open('backup')}
          onOpenShortcuts={() => open('shortcuts')}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header onOpenMobile={() => setMobileOpen(true)} onOpenSearch={() => open('search')} />
          <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {/* key: повторный переход (например, из поиска) заново открывает страницу на нужной вкладке */}
            <Outlet key={`${location.key}:${dataVersion}`} />
          </main>
        </div>
        {overlay === 'search' && <GlobalSearchModal onClose={closeOverlay} />}
        {overlay === 'shortcuts' && <ShortcutsModal onClose={closeOverlay} />}
        {overlay === 'backup' && <BackupModal onClose={closeOverlay} />}
        {overlay === 'account' && <AccountModal onClose={closeOverlay} onOpenBackup={() => open('backup')} />}
        <SyncChoice />
        <RestoreNotice />
        </AccountProvider>
      </ToastProvider>
    </div>
  );
}

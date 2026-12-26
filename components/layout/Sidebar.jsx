import { useEffect } from 'react';
import SidebarContent from './SidebarContent';

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile, onOpenBackup, onOpenShortcuts }) {
  // Esc закрывает мобильное меню; блокируем прокрутку страницы под ним.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && onCloseMobile();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Десктоп */}
      <aside
        className={`hidden shrink-0 border-r border-line bg-card transition-[width] duration-200 md:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <SidebarContent collapsed={collapsed} onToggleCollapse={onToggleCollapse} onOpenBackup={onOpenBackup} onOpenShortcuts={onOpenShortcuts} />
      </aside>

      {/* Мобильный drawer */}
      <div className={`fixed inset-0 z-40 md:hidden ${mobileOpen ? '' : 'pointer-events-none'}`} aria-hidden={!mobileOpen} {...(mobileOpen ? {} : { inert: '' })}>
        <div
          onClick={onCloseMobile}
          className={`absolute inset-0 bg-stone-950/50 transition-opacity duration-200 ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <aside
          className={`absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line bg-card shadow-modal transition-transform duration-200 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <SidebarContent onNavigate={onCloseMobile} onClose={onCloseMobile} onOpenBackup={onOpenBackup} onOpenShortcuts={onOpenShortcuts} />
        </aside>
      </div>
    </>
  );
}

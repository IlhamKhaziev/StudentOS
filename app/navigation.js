import { LayoutDashboard, GraduationCap, FolderOpen, Wallet, Briefcase } from 'lucide-react';

// Единый источник правды для меню, заголовков и маршрутов.
export const NAV_ITEMS = [
  { id: 'dashboard', path: '/', icon: LayoutDashboard, end: true },
  { id: 'study', path: '/study', icon: GraduationCap },
  { id: 'files', path: '/files', icon: FolderOpen },
  { id: 'finance', path: '/finance', icon: Wallet },
  { id: 'career', path: '/career', icon: Briefcase },
];

export function findNavItem(pathname) {
  return (
    NAV_ITEMS.find((item) => (item.end ? pathname === item.path : pathname.startsWith(item.path))) ||
    NAV_ITEMS[0]
  );
}

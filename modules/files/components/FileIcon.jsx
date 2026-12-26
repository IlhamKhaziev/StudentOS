import { File, FileArchive, FileImage, FileSpreadsheet, FileText, FileVideo, Presentation } from 'lucide-react';

const ICONS = {
  image: { Icon: FileImage, cls: 'bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300' },
  pdf: { Icon: FileText, cls: 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300' },
  text: { Icon: FileText, cls: 'bg-slate-200 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300' },
  doc: { Icon: FileText, cls: 'bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  sheet: { Icon: FileSpreadsheet, cls: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  slides: { Icon: Presentation, cls: 'bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300' },
  media: { Icon: FileVideo, cls: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' },
  archive: { Icon: FileArchive, cls: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  other: { Icon: File, cls: 'bg-subtle text-muted' },
};

export default function FileIcon({ kind, size = 20 }) {
  const { Icon, cls } = ICONS[kind] || ICONS.other;
  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${cls}`}>
      <Icon size={size} aria-hidden="true" />
    </span>
  );
}

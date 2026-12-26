import { FolderOpen, NotebookPen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import WidgetCard from './WidgetCard';
import FileIcon from '../../files/components/FileIcon';
import { folderPath, formatSize } from '../../files/filesUtils';
import { plainSnippet } from '../../files/markdownUtils';
import { formatShortDate, toISODate } from '../../../utils/date';

const LIMIT = 5;
const localDate = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : toISODate(d); };

export default function RecentFilesWidget({ files, notes, folders }) {
  const { t, i18n } = useTranslation();
  const items = [
    ...files.map((f) => ({ type: 'file', id: f.id, at: f.createdAt || '', title: f.name, kind: f.kind, sub: `${formatSize(f.size, t, i18n.resolvedLanguage)} · ${folderPath(folders, f.folderId).map((x) => x.name).join(' / ') || t('dashboard.files.root')}` })),
    ...notes.map((n) => ({ type: 'note', id: n.id, at: n.updatedAt || n.createdAt || '', title: n.title || t('files.notes.untitled'), sub: plainSnippet(n.body, 60) || t('files.notes.noText') })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, LIMIT);

  return (
    <WidgetCard id="w-files" icon={FolderOpen} title={t('dashboard.files.title')} links={[{ to: '/files', label: t('dashboard.files.open') }]}>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{t('dashboard.files.empty')}</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((it) => (
            <li key={`${it.type}-${it.id}`} className="flex min-w-0 items-center gap-3">
              {it.type === 'file'
                ? <FileIcon kind={it.kind} size={18} />
                : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"><NotebookPen size={18} aria-hidden="true" /></span>}
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">{it.title}</p>
                <p className="line-clamp-2 break-words text-xs text-muted">{it.sub}</p>
              </div>
              {it.at && <span className="shrink-0 text-xs text-muted">{formatShortDate(localDate(it.at))}</span>}
            </li>
          ))}
        </ul>
      )}
    </WidgetCard>
  );
}

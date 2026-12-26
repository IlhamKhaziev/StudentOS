import { useMemo, useState } from 'react';
import { BookOpen, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { readPortfolioTasks } from '../careerUtils';

// Импорт учебных проектов (задачи с пометкой «в портфолио») в секцию «Проекты».
export default function ImportProjectsModal({ importedIds, onImport, onClose }) {
  const { t } = useTranslation();
  const tasks = useMemo(() => readPortfolioTasks(importedIds), [importedIds]);
  const [selected, setSelected] = useState(() => new Set(tasks.map((x) => x.id)));

  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const submit = (e) => {
    e?.preventDefault();
    const chosen = tasks.filter((x) => selected.has(x.id));
    if (chosen.length) onImport(chosen);
  };

  return (
    <Modal
      title={t('career.import.title')}
      onClose={onClose}
      onSubmit={submit}
      footer={(
        <>
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-muted hover:bg-subtle hover:text-ink">{t('study.common.cancel')}</button>
          <button type="submit" disabled={selected.size === 0} className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 dark:text-stone-900">
            <Download size={16} aria-hidden="true" />{t('career.import.submit', { value: selected.size })}
          </button>
        </>
      )}
    >
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <BookOpen size={28} className="text-muted" aria-hidden="true" />
          <p className="text-sm font-medium">{t('career.import.emptyTitle')}</p>
          <p className="max-w-sm text-sm text-muted">{t('career.import.emptyHint')}</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted">{t('career.import.hint')}</p>
          <ul className="space-y-2">
            {tasks.map((x) => (
              <li key={x.id}>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 hover:bg-subtle">
                  <input type="checkbox" checked={selected.has(x.id)} onChange={() => toggle(x.id)} className="mt-1 h-4 w-4 shrink-0 accent-brand" />
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-medium">{x.title || t('career.import.untitled')}</span>
                    {x.subject && <span className="mt-0.5 inline-block rounded bg-brand-soft px-1.5 py-0.5 text-xs text-brand-ink">{x.subject}</span>}
                    {x.description && <span className="mt-1 line-clamp-2 block break-words text-xs text-muted">{x.description}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

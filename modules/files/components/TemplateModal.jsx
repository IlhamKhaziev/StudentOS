import { useState } from 'react';
import { BookOpen, FileText, ListChecks, Rocket } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { NOTE_TEMPLATES } from '../noteLinks';

const ICONS = { blank: FileText, lecture: BookOpen, cheat: ListChecks, project: Rocket };
const fieldClass = 'h-10 w-full min-w-0 rounded-xl border border-line bg-app px-3 text-sm focus:border-brand';

// Выбор шаблона новой заметки + (необязательно) связи с предметом, задачей и занятием.
export default function TemplateModal({ links, initial, onPick, onClose }) {
  const { t } = useTranslation();
  const [subject, setSubject] = useState(initial?.subject || '');
  const [taskId, setTaskId] = useState(initial?.taskId || '');
  const [classId, setClassId] = useState(initial?.classId || '');
  const [template, setTemplate] = useState(initial?.template || (initial?.classId ? 'lecture' : 'blank'));
  const label = (c) => `${t(`study.schedule.days.${c.day}`)} ${c.start} · ${c.subject}`;

  const onTask = (id) => {
    setTaskId(id);
    const task = links.tasks.find((x) => x.id === id);
    if (task?.subject) setSubject(task.subject);
  };
  const onClass = (id) => {
    setClassId(id);
    const cls = links.classes.find((x) => x.id === id);
    if (cls?.subject) setSubject(cls.subject);
  };

  const submit = (e) => {
    e.preventDefault();
    const task = links.tasks.find((x) => x.id === taskId);
    const cls = links.classes.find((x) => x.id === classId);
    onPick({ template, subject, taskId, classId, taskTitle: task?.title || '', classLabel: cls ? label(cls) : '', title: initial?.title || '' });
  };

  return (
    <Modal title={t('files.templates.title')} onClose={onClose} onSubmit={submit} maxWidth="max-w-xl"
      footer={(
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink">{t('study.common.cancel')}</button>
          <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900" data-testid="template-create">{t('files.templates.create')}</button>
        </div>
      )}>
      <div role="radiogroup" aria-label={t('files.templates.title')} className="grid gap-2 sm:grid-cols-2">
        {NOTE_TEMPLATES.map((id) => {
          const Icon = ICONS[id];
          const on = template === id;
          return (
            <button key={id} type="button" role="radio" aria-checked={on} onClick={() => setTemplate(id)} data-testid={`template-${id}`}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left ${on ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line hover:bg-subtle'}`}>
              <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0"><span className="block text-sm font-semibold">{t(`files.templates.${id}.name`)}</span><span className="block text-xs text-muted">{t(`files.templates.${id}.desc`)}</span></span>
            </button>
          );
        })}
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{t('files.links.title')}</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="min-w-0 text-xs text-muted">{t('files.links.subject')}
            <select value={subject} onChange={(e) => setSubject(e.target.value)} className={`${fieldClass} mt-1 text-ink`} data-testid="tpl-subject">
              <option value="">{t('files.links.none')}</option>
              {links.subjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-xs text-muted">{t('files.links.task')}
            <select value={taskId} onChange={(e) => onTask(e.target.value)} className={`${fieldClass} mt-1 text-ink`} data-testid="tpl-task">
              <option value="">{t('files.links.none')}</option>
              {links.tasks.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-xs text-muted">{t('files.links.class')}
            <select value={classId} onChange={(e) => onClass(e.target.value)} className={`${fieldClass} mt-1 text-ink`} data-testid="tpl-class">
              <option value="">{t('files.links.none')}</option>
              {links.classes.map((c) => <option key={c.id} value={c.id}>{label(c)}</option>)}
            </select>
          </label>
        </div>
      </fieldset>
    </Modal>
  );
}

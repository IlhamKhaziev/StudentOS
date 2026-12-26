import { useEffect, useRef, useState } from 'react';
import { NotebookPen, Plus, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { startNoteFor } from '../../files/noteLinks';
import { useTranslation } from 'react-i18next';
import { uid } from '../../../utils/id';
import { PRIORITIES, PRIORITY_STYLES, STATUSES } from '../studyUtils';

const NEW_SUBJECT = '__new__';
const fieldClass =
  'w-full rounded-xl border border-line bg-app px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-brand';
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted';

export default function TaskModal({ task, defaults, defaultStatus = 'todo', subjects, onSave, onDelete, onClose }) {
  const { t } = useTranslation();
  const isEdit = Boolean(task);
  const navigate = useNavigate();
  const titleRef = useRef(null);

  const [form, setForm] = useState(() => ({
    title: task?.title ?? defaults?.title ?? '',
    description: task?.description ?? '',
    subject: task?.subject ?? defaults?.subject ?? '',
    priority: task?.priority ?? 'medium',
    deadline: task?.deadline ?? defaults?.deadline ?? '',
    status: task?.status ?? defaultStatus,
    subtasks: task?.subtasks ?? [],
  }));
  const [addingSubject, setAddingSubject] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [error, setError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const addSubtask = () => {
    const text = subtaskDraft.trim();
    if (!text) return;
    update({ subtasks: [...form.subtasks, { id: uid(), text, done: false }] });
    setSubtaskDraft('');
  };

  const toggleSubtask = (id) =>
    update({ subtasks: form.subtasks.map((s) => (s.id === id ? { ...s, done: !s.done } : s)) });
  const removeSubtask = (id) => update({ subtasks: form.subtasks.filter((s) => s.id !== id) });

  const submit = (e) => {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setError(true);
      titleRef.current?.focus();
      return;
    }
    const pending = subtaskDraft.trim();
    const subtasks = [
      ...form.subtasks.filter((s) => s.text.trim()),
      ...(pending ? [{ id: uid(), text: pending, done: false }] : []),
    ];
    onSave({
      ...(task || {}),
      id: task?.id ?? uid(),
      title,
      description: form.description.trim(),
      subject: addingSubject ? newSubject.trim() : form.subject,
      priority: form.priority,
      deadline: form.deadline,
      status: form.status,
      subtasks,
      inPortfolio: task?.inPortfolio ?? false,
      createdAt: task?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="card flex max-h-[92dvh] w-full max-w-xl animate-fade-in flex-col rounded-b-none shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="task-modal-title" className="min-w-0 break-words text-lg font-semibold">
            {isEdit ? t('study.modal.editTitle') : t('study.modal.createTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('study.common.close')}
            className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div>
            <label htmlFor="task-title" className={labelClass}>{t('study.modal.fieldTitle')}</label>
            <input
              id="task-title"
              ref={titleRef}
              value={form.title}
              maxLength={120}
              onChange={(e) => {
                update({ title: e.target.value });
                if (error) setError(false);
              }}
              placeholder={t('study.modal.titlePlaceholder')}
              aria-invalid={error}
              className={`${fieldClass} ${error ? 'border-red-500' : ''}`}
            />
            {error && <p className="mt-1 text-xs text-red-500">{t('study.modal.titleRequired')}</p>}
          </div>

          <div>
            <label htmlFor="task-desc" className={labelClass}>{t('study.modal.description')}</label>
            <textarea
              id="task-desc"
              rows={3}
              maxLength={1000}
              value={form.description}
              onChange={(e) => update({ description: e.target.value })}
              placeholder={t('study.modal.descriptionPlaceholder')}
              className={`${fieldClass} resize-y`}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-subject" className={labelClass}>{t('study.modal.subject')}</label>
              <select
                id="task-subject"
                value={addingSubject ? NEW_SUBJECT : form.subject}
                onChange={(e) => {
                  if (e.target.value === NEW_SUBJECT) setAddingSubject(true);
                  else {
                    setAddingSubject(false);
                    update({ subject: e.target.value });
                  }
                }}
                className={fieldClass}
              >
                <option value="">{t('study.modal.noSubject')}</option>
                {subjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
                {form.subject && !subjects.includes(form.subject) && (
                  <option value={form.subject}>{form.subject}</option>
                )}
                <option value={NEW_SUBJECT}>＋ {t('study.modal.newSubject')}</option>
              </select>
              {addingSubject && (
                <input
                  value={newSubject}
                  maxLength={40}
                  autoFocus
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder={t('study.modal.newSubjectPlaceholder')}
                  aria-label={t('study.modal.newSubject')}
                  className={`${fieldClass} mt-2`}
                />
              )}
            </div>

            <div>
              <label htmlFor="task-deadline" className={labelClass}>{t('study.modal.deadline')}</label>
              <input
                id="task-deadline"
                type="date"
                value={form.deadline}
                onChange={(e) => update({ deadline: e.target.value })}
                className={fieldClass}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset>
              <legend className={labelClass}>{t('study.priority.label')}</legend>
              <div className="flex gap-1.5">
                {PRIORITIES.map((p) => (
                  <label key={p} className="min-w-0 flex-1">
                    <input
                      type="radio"
                      name="priority"
                      value={p}
                      checked={form.priority === p}
                      onChange={() => update({ priority: p })}
                      className="peer sr-only"
                    />
                    <span
                      className={`block cursor-pointer truncate rounded-lg border border-line px-1 py-2 text-center text-xs font-medium transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${
                        form.priority === p ? `border-transparent ${PRIORITY_STYLES[p]}` : 'text-muted'
                      }`}
                    >
                      {t(`study.priority.${p}`)}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="task-status" className={labelClass}>{t('study.modal.status')}</label>
              <select
                id="task-status"
                value={form.status}
                onChange={(e) => update({ status: e.target.value })}
                className={fieldClass}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{t(`study.status.${s}`)}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className={labelClass}>{t('study.modal.subtasks')}</span>
            {form.subtasks.length > 0 && (
              <ul className="mb-2 space-y-1.5">
                {form.subtasks.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 rounded-lg bg-subtle px-2.5 py-1.5">
                    <input
                      type="checkbox"
                      checked={s.done}
                      onChange={() => toggleSubtask(s.id)}
                      aria-label={s.text}
                      className="h-4 w-4 shrink-0 rounded accent-brand"
                    />
                    <span className={`min-w-0 flex-1 break-words text-sm ${s.done ? 'text-muted line-through' : ''}`}>
                      {s.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSubtask(s.id)}
                      aria-label={t('study.modal.removeSubtask')}
                      className="shrink-0 rounded p-1 text-muted hover:text-red-500"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <input
                value={subtaskDraft}
                maxLength={120}
                onChange={(e) => setSubtaskDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
                placeholder={t('study.modal.subtaskPlaceholder')}
                aria-label={t('study.modal.subtaskPlaceholder')}
                className={fieldClass}
              />
              <button
                type="button"
                onClick={addSubtask}
                aria-label={t('study.modal.addSubtask')}
                title={t('study.modal.addSubtask')}
                className="shrink-0 rounded-xl border border-line px-3 text-muted transition hover:border-brand hover:text-brand"
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {isEdit && (
              <button
                type="button"
                onClick={() => startNoteFor(navigate, { subject: task.subject || '', taskId: task.id, title: task.title })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm font-medium text-muted hover:border-brand hover:text-brand"
                data-testid="task-note"
              >
                <NotebookPen size={16} aria-hidden="true" />
                {t('study.modal.note')}
              </button>
            )}
            {isEdit &&
              (confirmDelete ? (
                <button
                  type="button"
                  onClick={() => onDelete(task.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"
                >
                  <Trash2 size={16} aria-hidden="true" />
                  {t('study.modal.confirmDelete')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <Trash2 size={16} aria-hidden="true" />
                  {t('study.modal.deleteTask')}
                </button>
              ))}
          </div>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink"
            >
              {t('study.common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900"
            >
              {t('study.common.save')}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

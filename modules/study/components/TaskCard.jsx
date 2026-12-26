import { forwardRef } from 'react';
import { Briefcase, CalendarDays, GripVertical, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatShortDate } from '../../../utils/date';
import { PRIORITY_STYLES, isOverdue, subjectStyle } from '../studyUtils';

const MAX_VISIBLE_SUBTASKS = 4;

// Презентационная карточка задачи. Используется и в колонке, и в DragOverlay.
const TaskCard = forwardRef(function TaskCard(
  {
    task,
    onEdit,
    onToggleSubtask,
    onTogglePortfolio,
    handleProps,
    handleRef,
    isOverlay = false,
    isDragging = false,
    style,
    ...rest
  },
  ref,
) {
  const { t } = useTranslation();
  const done = task.status === 'done';
  const overdue = isOverdue(task);
  const subtasks = task.subtasks || [];
  const doneCount = subtasks.filter((s) => s.done).length;
  const percent = subtasks.length ? Math.round((doneCount / subtasks.length) * 100) : 0;
  const hidden = Math.max(0, subtasks.length - MAX_VISIBLE_SUBTASKS);

  return (
    <article
      ref={ref}
      style={style}
      className={`card group relative p-3.5 transition-shadow ${
        isDragging ? 'opacity-40' : ''
      } ${isOverlay ? 'rotate-1 cursor-grabbing shadow-xl ring-2 ring-brand' : 'cursor-grab hover:shadow-md active:cursor-grabbing'}`}
      {...rest}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          ref={handleRef}
          {...handleProps}
          aria-label={t('study.kanban.dragHandle')}
          className="-ml-1 mt-0.5 shrink-0 rounded p-0.5 text-muted/60 hover:text-ink"
        >
          <GripVertical size={16} aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1">
          <h4 className={`break-words text-sm font-semibold leading-snug ${done ? 'text-muted line-through' : ''}`}>
            {task.title}
          </h4>
          {task.description && (
            <p className="mt-1 line-clamp-2 break-words text-xs leading-relaxed text-muted">{task.description}</p>
          )}
        </div>

        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label={t('study.common.edit')}
            title={t('study.common.edit')}
            className="shrink-0 rounded-lg p-1.5 text-muted transition hover:bg-subtle hover:text-ink"
          >
            <Pencil size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Теги */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {task.subject && (
          <span className={`max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-medium ${subjectStyle(task.subject)}`}>
            {task.subject}
          </span>
        )}
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.medium}`}>
          {t(`study.priority.${task.priority}`)}
        </span>
        {task.deadline && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
              overdue ? 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300' : 'bg-subtle text-muted'
            }`}
          >
            <CalendarDays size={11} aria-hidden="true" />
            {formatShortDate(task.deadline)}
            {overdue && <span>· {t('study.kanban.overdue')}</span>}
          </span>
        )}
        {done && task.inPortfolio && (
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-ink">
            <Briefcase size={11} aria-hidden="true" />
            {t('study.kanban.inPortfolio')}
          </span>
        )}
      </div>

      {/* Чек-лист */}
      {subtasks.length > 0 && (
        <div className="mt-3">
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percent}%` }} />
            </div>
            <span className="shrink-0 text-[11px] tabular-nums text-muted">
              {t('study.kanban.subtasksProgress', { done: doneCount, total: subtasks.length })}
            </span>
          </div>
          <ul className="mt-2 space-y-1">
            {subtasks.slice(0, MAX_VISIBLE_SUBTASKS).map((s) => (
              <li key={s.id}>
                <label className="flex cursor-pointer items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={s.done}
                    onChange={() => onToggleSubtask?.(task.id, s.id)}
                    disabled={!onToggleSubtask}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded accent-brand"
                  />
                  <span className={`min-w-0 break-words ${s.done ? 'text-muted line-through' : ''}`}>{s.text}</span>
                </label>
              </li>
            ))}
          </ul>
          {hidden > 0 && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="mt-1.5 text-[11px] font-medium text-brand hover:underline"
            >
              {t('study.kanban.moreSubtasks', { value: hidden })}
            </button>
          )}
        </div>
      )}

      {/* «В портфолио» — только для завершённых задач */}
      {done && onTogglePortfolio && (
        <button
          type="button"
          onClick={() => onTogglePortfolio(task.id)}
          aria-pressed={task.inPortfolio}
          className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            task.inPortfolio
              ? 'border-brand bg-brand-soft text-brand-ink'
              : 'border-line text-muted hover:border-brand hover:text-brand'
          }`}
        >
          <Briefcase size={14} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">
            {task.inPortfolio ? t('study.kanban.removeFromPortfolio') : t('study.kanban.addToPortfolio')}
          </span>
        </button>
      )}
    </article>
  );
});

export default TaskCard;

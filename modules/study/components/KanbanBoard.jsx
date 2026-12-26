import { useCommand } from '../../../utils/commands';
import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus, Search, SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import TaskCard from './TaskCard';
import TaskModal from './TaskModal';
import { COLUMN_DOT, PRIORITIES, STATUSES, normalizeTask, uniqueSubjects } from '../studyUtils';

// PointerSensor только для мыши/пера: на тач-экранах перетаскивание включается долгим нажатием
// (TouchSensor), поэтому обычная прокрутка колонок пальцем не конфликтует с drag-and-drop.
class MousePointerSensor extends PointerSensor {
  static activators = [
    {
      eventName: 'onPointerDown',
      handler: ({ nativeEvent: event }, { onActivation }) => {
        if (event.pointerType === 'touch' || !event.isPrimary || event.button !== 0) return false;
        onActivation?.({ event });
        return true;
      },
    },
  ];
}

const COLUMN_PREFIX = 'col:';
const isColumnId = (id) => String(id).startsWith(COLUMN_PREFIX);
const selectClass =
  'h-10 min-w-0 rounded-xl border border-line bg-card px-3 text-sm text-ink focus:border-brand';

function SortableTask({ task, onEdit, onToggleSubtask, onTogglePortfolio }) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  return (
    <TaskCard
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      task={task}
      isDragging={isDragging}
      onEdit={onEdit}
      onToggleSubtask={onToggleSubtask}
      onTogglePortfolio={onTogglePortfolio}
      handleRef={setActivatorNodeRef}
      handleProps={{ ...attributes, 'aria-roledescription': t('study.kanban.draggableTask') }}
      {...listeners}
    />
  );
}

function Column({ status, items, onAdd, ...handlers }) {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({ id: `${COLUMN_PREFIX}${status}` });

  return (
    <section
      aria-label={t(`study.status.${status}`)}
      className={`flex w-[85vw] max-w-sm shrink-0 snap-start flex-col rounded-2xl border bg-subtle/60 p-3 transition-colors sm:w-80 lg:w-auto lg:max-w-none lg:flex-1 ${
        isOver ? 'border-brand' : 'border-line'
      }`}
    >
      <header className="mb-3 flex items-center gap-2 px-1">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${COLUMN_DOT[status]}`} aria-hidden="true" />
        <h3 className="min-w-0 flex-1 break-words text-sm font-semibold">{t(`study.status.${status}`)}</h3>
        <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-xs font-medium tabular-nums text-muted">
          {items.length}
        </span>
        <button
          type="button"
          onClick={() => onAdd(status)}
          aria-label={t('study.kanban.addTask')}
          title={t('study.kanban.addTask')}
          className="shrink-0 rounded-lg p-1 text-muted transition hover:bg-card hover:text-brand"
        >
          <Plus size={18} aria-hidden="true" />
        </button>
      </header>

      <div ref={setNodeRef} className="min-h-[120px] flex-1">
        <SortableContext items={items.map((x) => x.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2.5">
            {items.map((task) => (
              <SortableTask key={task.id} task={task} {...handlers} />
            ))}
          </div>
        </SortableContext>
        {items.length === 0 && (
          <div className="rounded-xl border border-dashed border-line px-3 py-8 text-center text-xs text-muted">
            {t('study.kanban.emptyColumn')}
          </div>
        )}
      </div>
    </section>
  );
}

export default function KanbanBoard({ tasks, setTasks, subjects, setSubjects }) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({ q: '', subject: 'all', priority: 'all' });
  const [modal, setModal] = useState(null); // { task, status }
  const [activeId, setActiveId] = useState(null);
  useCommand('new', (payload) => setModal({ task: null, status: 'todo', defaults: payload && typeof payload === 'object' ? payload : null }));
  useCommand('openTask', (payload) => {
    const task = tasks.find((x) => x.id === payload?.taskId);
    if (task) setModal({ task, status: task.status });
  });
  useCommand('filter', (payload) => payload?.subject && setFilters((f) => ({ ...f, subject: payload.subject })));

  const sensors = useSensors(
    useSensor(MousePointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const allSubjects = useMemo(() => uniqueSubjects(subjects, tasks), [subjects, tasks]);
  const filtersActive = filters.q.trim() !== '' || filters.subject !== 'all' || filters.priority !== 'all';

  const visible = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return tasks.filter(
      (task) =>
        (!q || task.title.toLowerCase().includes(q)) &&
        (filters.subject === 'all' || task.subject === filters.subject) &&
        (filters.priority === 'all' || task.priority === filters.priority),
    );
  }, [tasks, filters]);

  const columns = STATUSES.map((status) => ({ status, items: visible.filter((x) => x.status === status) }));
  const activeTask = activeId ? tasks.find((x) => x.id === activeId) : null;

  /* ---------- Действия над задачами ---------- */

  const toggleSubtask = (taskId, subId) =>
    setTasks((prev) =>
      prev.map((x) =>
        x.id === taskId ? { ...x, subtasks: x.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)) } : x,
      ),
    );

  const togglePortfolio = (taskId) =>
    setTasks((prev) => prev.map((x) => (x.id === taskId ? { ...x, inPortfolio: !x.inPortfolio } : x)));

  const saveTask = (data) => {
    const task = normalizeTask(data);
    if (task.subject && !subjects.includes(task.subject)) setSubjects((prev) => [...prev, task.subject]);
    setTasks((prev) => (prev.some((x) => x.id === task.id) ? prev.map((x) => (x.id === task.id ? task : x)) : [...prev, task]));
    setModal(null);
  };

  const deleteTask = (id) => {
    setTasks((prev) => prev.filter((x) => x.id !== id));
    setModal(null);
  };

  /* ---------- Drag-and-drop ---------- */

  const statusOf = (id) => (isColumnId(id) ? String(id).slice(COLUMN_PREFIX.length) : tasks.find((x) => x.id === id)?.status);

  const handleDragOver = ({ active, over }) => {
    if (!over) return;
    const from = statusOf(active.id);
    const to = statusOf(over.id);
    if (!from || !to || from === to) return;

    setTasks((prev) => {
      const current = prev.find((x) => x.id === active.id);
      if (!current || current.status === to) return prev;
      const moved = normalizeTask({ ...current, status: to });
      const rest = prev.filter((x) => x.id !== active.id);
      const overIndex = isColumnId(over.id) ? -1 : rest.findIndex((x) => x.id === over.id);
      if (overIndex === -1) rest.push(moved);
      else rest.splice(overIndex, 0, moved);
      return rest;
    });
  };

  const handleDragEnd = ({ active, over }) => {
    setActiveId(null);
    if (!over || active.id === over.id || isColumnId(over.id)) return;
    setTasks((prev) => {
      const from = prev.findIndex((x) => x.id === active.id);
      const to = prev.findIndex((x) => x.id === over.id);
      if (from < 0 || to < 0 || prev[from].status !== prev[to].status) return prev;
      return arrayMove(prev, from, to);
    });
  };

  const taskTitle = (id) => tasks.find((x) => x.id === id)?.title ?? '';
  const columnName = (id) => {
    const s = statusOf(id);
    return s ? t(`study.status.${s}`) : '';
  };
  const announcements = {
    onDragStart: ({ active }) => t('study.kanban.announce.pickedUp', { title: taskTitle(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? t('study.kanban.announce.movedTo', { title: taskTitle(active.id), column: columnName(over.id) }) : undefined,
    onDragEnd: ({ active, over }) =>
      over ? t('study.kanban.announce.dropped', { title: taskTitle(active.id), column: columnName(over.id) }) : undefined,
    onDragCancel: ({ active }) => t('study.kanban.announce.cancelled', { title: taskTitle(active.id) }),
  };

  const closeModal = () => setModal(null);

  return (
    <div className="space-y-4">
      {/* Панель фильтров */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 sm:min-w-[220px] sm:flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            placeholder={t('study.kanban.searchPlaceholder')}
            aria-label={t('study.kanban.searchPlaceholder')}
            className="h-10 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-brand"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <select
            value={filters.subject}
            onChange={(e) => setFilters((f) => ({ ...f, subject: e.target.value }))}
            aria-label={t('study.kanban.subjectFilter')}
            className={selectClass}
          >
            <option value="all">{t('study.kanban.allSubjects')}</option>
            {allSubjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={filters.priority}
            onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}
            aria-label={t('study.kanban.priorityFilter')}
            className={selectClass}
          >
            <option value="all">{t('study.kanban.allPriorities')}</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{t(`study.priority.${p}`)}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setModal({ task: null, status: 'todo' })}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900"
        >
          <Plus size={18} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{t('study.kanban.addTask')}</span>
        </button>
      </div>

      {filtersActive && visible.length === 0 && (
        <div className="card flex flex-col items-center gap-2 px-4 py-8 text-center">
          <SearchX size={28} className="text-muted" aria-hidden="true" />
          <p className="text-sm text-muted">{t('study.kanban.noResults')}</p>
          <button
            type="button"
            onClick={() => setFilters({ q: '', subject: 'all', priority: 'all' })}
            className="text-sm font-medium text-brand hover:underline"
          >
            {t('study.kanban.resetFilters')}
          </button>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={({ active }) => setActiveId(active.id)}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{
          screenReaderInstructions: { draggable: t('study.kanban.dndInstructions') },
          announcements,
        }}
      >
        {/* На мобильных колонки скроллятся по горизонтали, на lg — три равные колонки */}
        <div className="-mx-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:snap-none lg:overflow-visible lg:px-0">
          {columns.map(({ status, items }) => (
            <Column
              key={status}
              status={status}
              items={items}
              onAdd={(s) => setModal({ task: null, status: s })}
              onEdit={(task) => setModal({ task, status: task.status })}
              onToggleSubtask={toggleSubtask}
              onTogglePortfolio={togglePortfolio}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? <TaskCard task={activeTask} isOverlay /> : null}
        </DragOverlay>
      </DndContext>

      {modal && (
        <TaskModal
          key={modal.task?.id ?? `new-${modal.status}`}
          task={modal.task}
          defaults={modal.defaults}
          defaultStatus={modal.status}
          subjects={allSubjects}
          onSave={saveTask}
          onDelete={deleteTask}
          onClose={closeModal}
        />
      )}
    </div>
  );
}

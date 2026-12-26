import { useEffect, useMemo } from 'react';
import { Calculator, CalendarDays, Kanban, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { runCommand, useCommand } from '../../utils/commands';
import { addDaysISO } from '../../utils/date';
import { useLocalStorageState } from '../../hooks/useLocalStorageState';
import GpaCalculator from './components/GpaCalculator';
import KanbanBoard from './components/KanbanBoard';
import ScheduleTab from './components/ScheduleTab';
import PomodoroTimer, { FinishedBanner } from './components/PomodoroTimer';
import { usePomodoro } from './hooks/usePomodoro';
import { getDefaultSubjects, getDefaultTasks } from './studyDefaults';

const TABS = [
  { id: 'kanban', icon: Kanban },
  { id: 'schedule', icon: CalendarDays },
  { id: 'pomodoro', icon: Timer },
  { id: 'gpa', icon: Calculator },
];

export default function StudyPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useLocalStorageState('studentos-study-tab', 'kanban');
  const [rawTasks, setTasks] = useLocalStorageState('studentos-study-tasks', getDefaultTasks);
  const [rawSubjects, setSubjects] = useLocalStorageState('studentos-study-subjects', getDefaultSubjects);
  // Таймер живёт здесь, чтобы он не сбрасывался при переключении вкладок.
  const pomodoro = usePomodoro();
  useCommand('focus', (payload) => pomodoro.startFocus(payload?.taskId));

  // Сохраняем демо-данные сразу: идентификаторы задач должны быть стабильными (на них ссылается таймер).
  useEffect(() => {
    setTasks((x) => x);
    setSubjects((x) => x);
  }, [setTasks, setSubjects]);

  // Защита от повреждённых данных в localStorage.
  const tasks = useMemo(
    () =>
      Array.isArray(rawTasks)
        ? rawTasks
            .filter((x) => x && typeof x === 'object' && x.id && typeof x.title === 'string')
            .map((x) => ({ ...x, subtasks: Array.isArray(x.subtasks) ? x.subtasks : [] }))
        : [],
    [rawTasks],
  );
  const subjects = useMemo(
    () => (Array.isArray(rawSubjects) ? rawSubjects.filter((s) => typeof s === 'string' && s) : []),
    [rawSubjects],
  );

  // Из расписания: задача по паре (срок — день ближайшей пары) и переход к задачам предмета.
  const createTaskFor = (cls) => {
    const todayIdx = ((new Date().getDay() + 6) % 7) + 1;
    runCommand('new', { subject: cls.subject, title: cls.subject, deadline: addDaysISO((cls.day - todayIdx + 7) % 7 || 7) });
    setTab('kanban');
  };
  const goToSubject = (subject) => {
    runCommand('filter', { subject });
    setTab('kanban');
  };

  const activeTab = TABS.some((x) => x.id === tab) ? tab : 'kanban';

  return (
    <div className="mx-auto max-w-7xl animate-fade-in space-y-5">
      <div>
        <h2 className="page-title break-words">{t('study.title')}</h2>
        <p className="mt-1 text-sm text-muted">{t('study.subtitle')}</p>
      </div>

      <FinishedBanner finished={pomodoro.finished} onDismiss={pomodoro.dismissFinished} />

      <div
        role="tablist"
        aria-label={t('study.tabs.label')}
        className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0"
      >
        {TABS.map(({ id, icon: Icon }) => {
          const selected = activeTab === id;
          return (
            <button
              key={id}
              id={`study-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`study-panel-${id}`}
              onClick={() => setTab(id)}
              className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition sm:px-4 ${
                selected ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              <Icon size={18} className="shrink-0" aria-hidden="true" />
              <span>{t(`study.tabs.${id}`)}</span>
              {id === 'pomodoro' && pomodoro.status === 'running' && (
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <div key={activeTab} className="animate-fade-in" role="tabpanel" id={`study-panel-${activeTab}`} aria-labelledby={`study-tab-${activeTab}`}>
        {activeTab === 'kanban' && (
          <KanbanBoard tasks={tasks} setTasks={setTasks} subjects={subjects} setSubjects={setSubjects} />
        )}
        {activeTab === 'schedule' && <ScheduleTab subjects={subjects} onCreateTask={createTaskFor} onGoToSubject={goToSubject} />}
        {activeTab === 'pomodoro' && <PomodoroTimer pomodoro={pomodoro} tasks={tasks} />}
        {activeTab === 'gpa' && <GpaCalculator />}
      </div>
    </div>
  );
}

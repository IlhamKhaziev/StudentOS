import { useMemo } from 'react';
import { useLocalStorageState } from '../../hooks/useLocalStorageState';
import { runCommand } from '../../utils/commands';
import { setStorage } from '../../utils/storage';
import { sanitizeSchedule } from '../study/schedule';

export const NOTE_TEMPLATES = ['blank', 'lecture', 'cheat', 'project'];

/** Предметы, задачи и занятия из модуля «Учёба» — для связей заметок (только чтение). */
export function useStudyLinks() {
  const [rawSubjects] = useLocalStorageState('studentos-study-subjects', []);
  const [rawTasks] = useLocalStorageState('studentos-study-tasks', []);
  const [rawSchedule] = useLocalStorageState('studentos-study-schedule', []);
  return useMemo(() => {
    const tasks = (Array.isArray(rawTasks) ? rawTasks : []).filter((x) => x && typeof x.id === 'string' && typeof x.title === 'string');
    const classes = sanitizeSchedule(rawSchedule);
    const subjects = [...new Set([
      ...(Array.isArray(rawSubjects) ? rawSubjects : []).filter((x) => typeof x === 'string' && x.trim()),
      ...tasks.map((x) => x.subject).filter(Boolean),
      ...classes.map((x) => x.subject).filter(Boolean),
    ])].sort((a, b) => a.localeCompare(b));
    return { subjects, tasks, classes };
  }, [rawSubjects, rawTasks, rawSchedule]);
}

const STUDY_TAB = 'studentos-study-tab';

/** Быстрый переход из заметки к связанной сущности в модуле «Учёба». */
export function openLinked(navigate, kind, value) {
  if (!value) return;
  if (kind === 'subject') {
    setStorage(STUDY_TAB, JSON.stringify('kanban'));
    runCommand('filter', { subject: value });
  } else if (kind === 'task') {
    setStorage(STUDY_TAB, JSON.stringify('kanban'));
    runCommand('openTask', { taskId: value });
  } else if (kind === 'class') {
    setStorage(STUDY_TAB, JSON.stringify('schedule'));
  }
  navigate('/study');
}

/** Из модуля «Учёба»: создать заметку с готовыми связями. */
export function startNoteFor(navigate, init) {
  runCommand('new', init);
  navigate('/files');
}

import i18n from '../../i18n';
import { uid } from '../../utils/id';
import { addDaysISO } from '../../utils/date';

// Демо-данные для первого запуска (когда localStorage пуст).
// Тексты берутся из словарей на текущем языке интерфейса.
const tr = (key) => i18n.t(key);

export function getDefaultSubjects() {
  return [tr('study.demo.subject1'), tr('study.demo.subject2'), tr('study.demo.subject3')];
}

export function getDefaultTasks() {
  const [math, programming, english] = getDefaultSubjects();
  const sub = (text, done = false) => ({ id: uid(), text, done });

  return [
    {
      id: uid(),
      title: tr('study.demo.task1.title'),
      description: tr('study.demo.task1.description'),
      subject: math,
      priority: 'high',
      deadline: addDaysISO(3),
      status: 'todo',
      inPortfolio: false,
      subtasks: [sub(tr('study.demo.task1.sub1')), sub(tr('study.demo.task1.sub2')), sub(tr('study.demo.task1.sub3'))],
      createdAt: new Date().toISOString(),
    },
    {
      id: uid(),
      title: tr('study.demo.task2.title'),
      description: tr('study.demo.task2.description'),
      subject: programming,
      priority: 'medium',
      deadline: addDaysISO(7),
      status: 'inProgress',
      inPortfolio: false,
      subtasks: [sub(tr('study.demo.task2.sub1'), true), sub(tr('study.demo.task2.sub2'), true), sub(tr('study.demo.task2.sub3'))],
      createdAt: new Date().toISOString(),
    },
    {
      id: uid(),
      title: tr('study.demo.task3.title'),
      description: tr('study.demo.task3.description'),
      subject: english,
      priority: 'low',
      deadline: addDaysISO(-1),
      status: 'done',
      inPortfolio: false,
      subtasks: [sub(tr('study.demo.task3.sub1'), true), sub(tr('study.demo.task3.sub2'), true)],
      createdAt: new Date().toISOString(),
    },
  ];
}

export function getDefaultCourses() {
  const [math, programming, english] = getDefaultSubjects();
  return [
    { id: uid(), name: math, credits: '5', score: '88', letter: 'B+' },
    { id: uid(), name: programming, credits: '4', score: '94', letter: 'A-' },
    { id: uid(), name: english, credits: '3', score: '76', letter: 'B-' },
  ];
}

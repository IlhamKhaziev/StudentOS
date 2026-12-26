import { addDaysISO, todayISO } from '../../utils/date';
import { parseNum } from '../../utils/number';

export const STATUSES = ['todo', 'inProgress', 'done'];
export const PRIORITIES = ['low', 'medium', 'high'];

export const PRIORITY_STYLES = {
  low: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  high: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
};

export const COLUMN_DOT = {
  todo: 'bg-slate-400',
  inProgress: 'bg-sky-500',
  done: 'bg-emerald-500',
};

const SUBJECT_STYLES = [
  'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
  'bg-lime-100 text-lime-800 dark:bg-lime-500/15 dark:text-lime-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  'bg-stone-100 text-stone-700 dark:bg-stone-500/15 dark:text-stone-300',
];

// Стабильный цвет тега по названию предмета.
export function subjectStyle(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return SUBJECT_STYLES[hash % SUBJECT_STYLES.length];
}

export function isOverdue(task) {
  return Boolean(task.deadline) && task.status !== 'done' && task.deadline < todayISO();
}

// В портфолио можно добавить только завершённые задачи.
export function normalizeTask(task) {
  return task.status === 'done' ? task : { ...task, inPortfolio: false };
}

export function uniqueSubjects(subjects, tasks) {
  return [...new Set([...subjects, ...tasks.map((t) => t.subject).filter(Boolean)])];
}

/* ---------- Числа ---------- */

export { parseNum };

export function formatMinutes(t, minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return t('study.common.minShort', { value: m });
  if (m === 0) return t('study.common.hourShort', { value: h });
  return `${t('study.common.hourShort', { value: h })} ${t('study.common.minShort', { value: m })}`;
}

/* ---------- Статистика Pomodoro ---------- */

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// Неделя — с понедельника по воскресенье.
export function computeStats(sessions, nowDate = new Date()) {
  const today = startOfDay(nowDate);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return { date, count: 0, minutes: 0, isToday: date.getTime() === today.getTime() };
  });

  const total = { today: { count: 0, minutes: 0 }, week: { count: 0, minutes: 0 } };
  sessions.forEach((s) => {
    const ended = new Date(s.endedAt);
    if (Number.isNaN(ended.getTime())) return;
    const dayStart = startOfDay(ended).getTime();
    const idx = days.findIndex((d) => d.date.getTime() === dayStart);
    if (idx === -1) return;
    days[idx].count += 1;
    days[idx].minutes += s.minutes;
    total.week.count += 1;
    total.week.minutes += s.minutes;
    if (days[idx].isToday) {
      total.today.count += 1;
      total.today.minutes += s.minutes;
    }
  });

  return { ...total, days };
}

/* ---------- Оценки и GPA ---------- */

// Шкала (4.0): буква, минимальный процент, баллы.
export const GRADE_SCALE = [
  { letter: 'A', min: 95, points: 4.0 },
  { letter: 'A-', min: 90, points: 3.67 },
  { letter: 'B+', min: 85, points: 3.33 },
  { letter: 'B', min: 80, points: 3.0 },
  { letter: 'B-', min: 75, points: 2.67 },
  { letter: 'C+', min: 70, points: 2.33 },
  { letter: 'C', min: 65, points: 2.0 },
  { letter: 'C-', min: 60, points: 1.67 },
  { letter: 'D+', min: 55, points: 1.33 },
  { letter: 'D', min: 50, points: 1.0 },
  { letter: 'F', min: 0, points: 0 },
];

export function percentToGrade(percent) {
  if (percent === null || percent < 0 || percent > 100) return null;
  return GRADE_SCALE.find((g) => percent >= g.min) || null;
}

export function letterToGrade(letter) {
  return GRADE_SCALE.find((g) => g.letter === letter) || null;
}

/* Компоненты оценки: практика/лабы, два рубежных, экзамен — с настраиваемыми весами. */
export const PART_IDS = ['lab', 'rk1', 'rk2', 'exam'];
export const DEFAULT_WEIGHTS = { lab: 20, rk1: 20, rk2: 20, exam: 40 };

export function defaultParts() {
  return Object.fromEntries(PART_IDS.map((id) => [id, { score: '', weight: String(DEFAULT_WEIGHTS[id]) }]));
}

const validScore = (n) => n !== null && n >= 0 && n <= 100;

/** percent — итог по заполненным компонентам; complete — заполнены все компоненты с весом > 0. */
export function computePartsTotal(course) {
  const parts = course.parts || {};
  let sum = 0;
  let weights = 0;
  let allWeights = 0;
  let missing = 0;
  PART_IDS.forEach((id) => {
    const w = parseNum(parts[id]?.weight);
    if (w === null || w <= 0) return;
    allWeights += w;
    const s = parseNum(parts[id]?.score);
    if (!validScore(s)) {
      missing += 1;
      return;
    }
    sum += s * w;
    weights += w;
  });
  const percent = weights > 0 ? sum / weights : null;
  return { percent, complete: allWeights > 0 && missing === 0, weights: allWeights, earned: weights > 0 ? sum / 100 : 0 };
}

export function gradeForCourse(course, mode) {
  if (course.useParts) {
    const total = computePartsTotal(course);
    return total.complete ? percentToGrade(Math.round(total.percent * 10) / 10) : null;
  }
  return mode === 'letter' ? letterToGrade(course.letter) : percentToGrade(parseNum(course.score));
}

export function computeGpa(courses, mode) {
  let credits = 0;
  let weighted = 0;
  let counted = 0;
  courses.forEach((c) => {
    const cr = parseNum(c.credits);
    const grade = gradeForCourse(c, mode);
    if (cr === null || cr <= 0 || !grade) return;
    credits += cr;
    weighted += cr * grade.points;
    counted += 1;
  });
  return { gpa: credits > 0 ? weighted / credits : null, credits, counted };
}

/* ---------- Калькулятор экзамена (РК1 30% + РК2 30% + экзамен 40%) ---------- */

export const EXAM_WEIGHTS = { rk1: 0.3, rk2: 0.3, exam: 0.4 };

export function computeExam(rk1, rk2, target) {
  const base = rk1 * EXAM_WEIGHTS.rk1 + rk2 * EXAM_WEIGHTS.rk2;
  const needed = (target - base) / EXAM_WEIGHTS.exam;
  const max = base + 100 * EXAM_WEIGHTS.exam;
  let status = 'possible';
  if (needed <= 0) status = 'guaranteed';
  else if (needed > 100 + 1e-9) status = 'impossible';
  // Округляем вверх до десятых, чтобы не «недобрать» из-за округления.
  const rounded = Math.ceil(needed * 10 - 1e-9) / 10;
  return { base, needed, rounded, max, status };
}

export { addDaysISO };

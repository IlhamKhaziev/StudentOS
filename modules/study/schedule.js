// Расписание: недели 1/2 (числитель/знаменатель). Чистые функции.
import { addDaysISO, toISODate } from '../../utils/date';

export const DAY_IDS = [1, 2, 3, 4, 5, 6, 7]; // 1 = понедельник
export const CLASS_TYPES = ['lecture', 'practice', 'lab', 'seminar', 'other'];
export const WEEK_MODES = ['both', '1', '2'];
const isTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export function sanitizeSchedule(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => x && typeof x === 'object' && x.id && DAY_IDS.includes(Number(x.day)) && isTime(x.start))
    .map((x) => ({
      ...x,
      day: Number(x.day),
      end: isTime(x.end) ? x.end : '',
      weeks: WEEK_MODES.includes(x.weeks) ? x.weeks : 'both',
      type: CLASS_TYPES.includes(x.type) ? x.type : 'other',
      subject: typeof x.subject === 'string' ? x.subject : '',
    }));
}

export function sanitizeScheduleSettings(raw) {
  const anchor = raw && typeof raw === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(raw.anchorDate) ? raw.anchorDate : '';
  return { anchorDate: anchor };
}

const at = (iso) => new Date(`${iso}T00:00:00`);

export function mondayOf(iso) {
  const d = at(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISODate(d);
}

const weekIndex = (iso) => Math.round((Date.parse(`${mondayOf(iso)}T00:00:00Z`) - Date.UTC(1970, 0, 5)) / (7 * 86400000));

/** Номер недели (1 или 2) для даты. Без якоря — по чётности недели с 5.01.1970 (стабильно и без сбоев на стыке годов). */
export function weekOf(iso, { anchorDate } = {}) {
  const base = anchorDate ? weekIndex(anchorDate) : 0;
  const diff = weekIndex(iso) - base;
  return ((diff % 2) + 2) % 2 === 0 ? 1 : 2;
}

/** Якорь, при котором неделя с датой `iso` получает номер `week`. */
export function anchorFor(iso, week) {
  return weekOf(iso, {}) === week ? mondayOf(iso) : addDaysISO(-7, at(mondayOf(iso)));
}

export const matchesWeek = (cls, week) => cls.weeks === 'both' || cls.weeks === String(week);

export function classesOf(schedule, week, day) {
  return schedule.filter((c) => c.day === day && matchesWeek(c, week)).sort((a, b) => a.start.localeCompare(b.start));
}

/** Следующее занятие от момента now (на этой и следующей неделе). */
export function nextClass(schedule, settings, now = new Date()) {
  const today = toISODate(now);
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  for (let i = 0; i < 15; i += 1) {
    const date = addDaysISO(i, now);
    const list = classesOf(schedule, weekOf(date, settings), ((at(date).getDay() + 6) % 7) + 1);
    const hit = list.find((c) => date !== today || (c.end || c.start) >= hhmm);
    if (hit) return { ...hit, date };
  }
  return null;
}

import { useMemo, useState } from 'react';
import { BookOpen, CalendarClock, ListPlus, NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import Modal from '../../../components/ui/Modal';
import { useLocalStorageState } from '../../../hooks/useLocalStorageState';
import { todayISO } from '../../../utils/date';
import { uid } from '../../../utils/id';
import { startNoteFor } from '../../files/noteLinks';
import {
  CLASS_TYPES, DAY_IDS, WEEK_MODES, anchorFor, classesOf, nextClass, sanitizeSchedule, sanitizeScheduleSettings, weekOf,
} from '../schedule';
import { subjectStyle } from '../studyUtils';

const fieldClass = 'h-10 w-full min-w-0 rounded-xl border border-line bg-app px-3 text-sm focus:border-brand';
const labelClass = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-muted';
const primary = 'rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900';
const secondary = 'rounded-xl border border-line px-4 py-2 text-sm font-medium text-muted hover:text-ink';

function ClassModal({ cls, defaults, subjects, onSave, onDelete, onClose }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => ({
    day: cls?.day ?? defaults.day, start: cls?.start ?? '09:00', end: cls?.end ?? '10:30', subject: cls?.subject ?? '',
    type: cls?.type ?? 'lecture', room: cls?.room ?? '', teacher: cls?.teacher ?? '', weeks: cls?.weeks ?? 'both',
  }));
  const [error, setError] = useState('');
  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.subject.trim()) return setError('subject');
    if (!form.start || (form.end && form.end <= form.start)) return setError('time');
    return onSave({ ...(cls || {}), id: cls?.id ?? uid(), ...form, day: Number(form.day), subject: form.subject.trim(), room: form.room.trim(), teacher: form.teacher.trim() });
  };

  return (
    <Modal title={t(cls ? 'study.schedule.editTitle' : 'study.schedule.createTitle')} onClose={onClose} onSubmit={submit} maxWidth="max-w-lg"
      footer={
        <>
          {cls && <button type="button" onClick={() => onDelete(cls.id)} className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 dark:text-red-400"><Trash2 size={16} aria-hidden="true" />{t('study.common.delete')}</button>}
          <div className="ml-auto flex gap-2"><button type="button" onClick={onClose} className={secondary}>{t('study.common.cancel')}</button><button type="submit" className={primary}>{t('study.common.save')}</button></div>
        </>
      }>
      <div>
        <label htmlFor="cl-subject" className={labelClass}>{t('study.schedule.subject')}</label>
        <input id="cl-subject" list="cl-subjects" maxLength={60} value={form.subject} onChange={(e) => update({ subject: e.target.value })} className={fieldClass} />
        <datalist id="cl-subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cl-day" className={labelClass}>{t('study.schedule.day')}</label>
          <select id="cl-day" value={form.day} onChange={(e) => update({ day: e.target.value })} className={fieldClass}>{DAY_IDS.map((d) => <option key={d} value={d}>{t(`study.schedule.days.${d}`)}</option>)}</select>
        </div>
        <div>
          <label htmlFor="cl-type" className={labelClass}>{t('study.schedule.type')}</label>
          <select id="cl-type" value={form.type} onChange={(e) => update({ type: e.target.value })} className={fieldClass}>{CLASS_TYPES.map((c) => <option key={c} value={c}>{t(`study.schedule.types.${c}`)}</option>)}</select>
        </div>
        <div>
          <label htmlFor="cl-start" className={labelClass}>{t('study.schedule.start')}</label>
          <input id="cl-start" type="time" value={form.start} onChange={(e) => update({ start: e.target.value })} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="cl-end" className={labelClass}>{t('study.schedule.end')}</label>
          <input id="cl-end" type="time" value={form.end} onChange={(e) => update({ end: e.target.value })} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="cl-room" className={labelClass}>{t('study.schedule.room')}</label>
          <input id="cl-room" maxLength={30} value={form.room} onChange={(e) => update({ room: e.target.value })} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="cl-weeks" className={labelClass}>{t('study.schedule.weeks')}</label>
          <select id="cl-weeks" value={form.weeks} onChange={(e) => update({ weeks: e.target.value })} className={fieldClass}>{WEEK_MODES.map((w) => <option key={w} value={w}>{t(`study.schedule.weekMode.${w}`)}</option>)}</select>
        </div>
      </div>
      <div>
        <label htmlFor="cl-teacher" className={labelClass}>{t('study.schedule.teacher')}</label>
        <input id="cl-teacher" maxLength={60} value={form.teacher} onChange={(e) => update({ teacher: e.target.value })} className={fieldClass} />
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t(`study.schedule.error.${error}`)}</p>}
    </Modal>
  );
}

export default function ScheduleTab({ subjects, onCreateTask, onGoToSubject }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [rawSchedule, setSchedule] = useLocalStorageState('studentos-study-schedule', []);
  const [rawSettings, setSettings] = useLocalStorageState('studentos-study-schedule-settings', {});
  const schedule = useMemo(() => sanitizeSchedule(rawSchedule), [rawSchedule]);
  const settings = useMemo(() => sanitizeScheduleSettings(rawSettings), [rawSettings]);
  const today = todayISO();
  const currentWeek = weekOf(today, settings);
  const [shown, setShown] = useState(currentWeek);
  const [modal, setModal] = useState(null);
  const todayDay = ((new Date().getDay() + 6) % 7) + 1;
  const next = nextClass(schedule, settings);

  const save = (cls) => {
    setSchedule((prev) => (prev.some((x) => x.id === cls.id) ? prev.map((x) => (x.id === cls.id ? cls : x)) : [...prev, cls]));
    setModal(null);
  };
  const remove = (id) => {
    setSchedule((prev) => prev.filter((x) => x.id !== id));
    setModal(null);
  };
  // Заметка по занятию: «Файлы и заметки» откроют выбор шаблона уже со связями (предмет и занятие).
  const newNote = (c) => startNoteFor(navigate, { subject: c.subject, classId: c.id, template: 'lecture' });

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div role="group" aria-label={t('study.schedule.weekSwitch')} className="inline-flex rounded-xl bg-subtle p-1">
          {[1, 2].map((w) => (
            <button key={w} type="button" aria-pressed={shown === w} onClick={() => setShown(w)} data-testid={`week-${w}`}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${shown === w ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
              {t(`study.schedule.week${w}`)}{w === currentWeek && <span className="ml-1.5 rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] text-brand-ink">{t('study.schedule.current')}</span>}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span data-testid="current-week">{t('study.schedule.nowWeek', { value: currentWeek })}</span>
          <button type="button" onClick={() => setSettings({ anchorDate: anchorFor(today, currentWeek === 1 ? 2 : 1) })} className="rounded-lg border border-line px-2 py-1 hover:border-brand hover:text-brand" data-testid="swap-weeks">{t('study.schedule.swap')}</button>
          <button type="button" onClick={() => setModal({ cls: null, day: todayDay })} className={`${primary} inline-flex items-center gap-1.5 !py-1.5`} data-testid="class-add"><Plus size={15} aria-hidden="true" />{t('study.schedule.add')}</button>
        </div>
      </div>

      {next && (
        <p className="flex items-center gap-2 rounded-xl bg-brand-soft px-4 py-2.5 text-sm text-brand-ink" data-testid="next-class">
          <CalendarClock size={16} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{t('study.schedule.next', { subject: next.subject, day: next.date === today ? t('study.schedule.todayWord') : t(`study.schedule.days.${((new Date(`${next.date}T00:00:00`).getDay() + 6) % 7) + 1}`), time: next.start })}</span>
        </p>
      )}

      {schedule.length === 0 && <p className="card px-4 py-10 text-center text-sm text-muted">{t('study.schedule.empty')}</p>}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {DAY_IDS.filter((d) => d < 6 || classesOf(schedule, shown, d).length > 0).map((day) => {
          const list = classesOf(schedule, shown, day);
          const isToday = day === todayDay && shown === currentWeek;
          return (
            <section key={day} className={`card p-3 ${isToday ? 'ring-2 ring-brand' : ''}`} aria-label={t(`study.schedule.days.${day}`)} data-testid={`day-${day}`}>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="journal-heading font-serif text-base font-bold">{t(`study.schedule.days.${day}`)}{isToday && <span className="ml-2 text-xs font-normal text-brand">{t('study.schedule.todayWord')}</span>}</h3>
                <button type="button" onClick={() => setModal({ cls: null, day })} aria-label={t('study.schedule.add')} title={t('study.schedule.add')} className="rounded-lg p-1 text-muted hover:text-brand"><Plus size={16} aria-hidden="true" /></button>
              </div>
              {list.length === 0 ? <p className="py-3 text-center text-xs text-muted">{t('study.schedule.free')}</p> : (
                <ul className="space-y-2">
                  {list.map((c) => (
                    <li key={c.id} className="rounded-xl border border-line p-2.5" data-testid="class-item">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold tabular-nums text-muted">{c.start}{c.end ? `–${c.end}` : ''}</p>
                          <p className="break-words text-sm font-semibold">{c.subject}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${subjectStyle(c.subject)}`}>{t(`study.schedule.types.${c.type}`)}</span>
                      </div>
                      {(c.room || c.teacher || c.weeks !== 'both') && (
                        <p className="mt-1 break-words text-xs text-muted">{[c.room && t('study.schedule.roomShort', { value: c.room }), c.teacher, c.weeks !== 'both' && t(`study.schedule.weekMode.${c.weeks}`)].filter(Boolean).join(' · ')}</p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        <button type="button" onClick={() => onCreateTask(c)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-subtle hover:text-brand" data-testid="class-task"><ListPlus size={13} aria-hidden="true" />{t('study.schedule.task')}</button>
                        <button type="button" onClick={() => newNote(c)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-subtle hover:text-brand"><NotebookPen size={13} aria-hidden="true" />{t('study.schedule.note')}</button>
                        <button type="button" onClick={() => onGoToSubject(c.subject)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-subtle hover:text-brand"><BookOpen size={13} aria-hidden="true" />{t('study.schedule.subjectTasks')}</button>
                        <button type="button" onClick={() => setModal({ cls: c })} aria-label={t('study.common.edit')} title={t('study.common.edit')} className="ml-auto rounded-lg p-1 text-muted hover:bg-subtle hover:text-ink"><Pencil size={14} aria-hidden="true" /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {modal && <ClassModal cls={modal.cls} defaults={{ day: modal.day }} subjects={subjects} onSave={save} onDelete={remove} onClose={() => setModal(null)} />}
    </div>
  );
}

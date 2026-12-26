import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Info, Plus, Trash2, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocalStorageState } from '../../../hooks/useLocalStorageState';
import { uid } from '../../../utils/id';
import { getDefaultCourses } from '../studyDefaults';
import {
  EXAM_WEIGHTS,
  GRADE_SCALE,
  PART_IDS,
  computePartsTotal,
  defaultParts,
  computeExam,
  computeGpa,
  gradeForCourse,
  parseNum,
} from '../studyUtils';

const inputClass =
  'h-10 w-full min-w-0 rounded-xl border border-line bg-app px-3 text-sm tabular-nums placeholder:text-muted/70 focus:border-brand';
const labelClass = 'mb-1 block text-xs text-muted lg:sr-only';
const TARGET_PRESETS = [50, 70, 90, 95];
const fmt = (n, digits = 1) => Number(n.toFixed(digits)).toString();

/* ===================== Таблица предметов и GPA ===================== */

function GpaSection() {
  const { t } = useTranslation();
  const [courses, setCourses] = useLocalStorageState('studentos-gpa-courses', getDefaultCourses);
  const [mode, setMode] = useLocalStorageState('studentos-gpa-mode', 'percent');

  const [semester, setSemester] = useState('all');
  const [open, setOpen] = useState(() => new Set());
  const all = useMemo(() => (Array.isArray(courses) ? courses : []).filter((c) => c && typeof c === 'object' && c.id), [courses]);
  const semesters = [...new Set(all.map((c) => String(c.semester || '1')))].sort((a, b) => Number(a) - Number(b));
  const activeSemester = semester === 'all' || semesters.includes(semester) ? semester : 'all';
  const list = activeSemester === 'all' ? all : all.filter((c) => String(c.semester || '1') === activeSemester);
  const inputMode = mode === 'letter' ? 'letter' : 'percent';
  const { gpa, credits, counted } = useMemo(() => computeGpa(list, inputMode), [list, inputMode]);
  const cumulative = useMemo(() => computeGpa(all, inputMode), [all, inputMode]);

  const update = (id, patch) => setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const openPanel = (id) => setOpen((prev) => new Set(prev).add(id));
  const togglePanel = (id) => setOpen((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const updatePart = (c, id, patch) => update(c.id, { parts: { ...(c.parts || defaultParts()), [id]: { ...(c.parts?.[id] || defaultParts()[id]), ...patch } } });
  const remove = (id) => setCourses((prev) => prev.filter((c) => c.id !== id));
  const add = () => setCourses((prev) => [...prev, { id: uid(), name: '', credits: '3', score: '', letter: '', semester: activeSemester === 'all' ? '1' : activeSemester }]);

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="journal-heading break-words font-serif text-xl font-bold">{t('study.gpa.title')}</h3>
          <p className="mt-1 text-sm text-muted">{t('study.gpa.subtitle')}</p>
        </div>
        <div role="group" aria-label={t('study.gpa.inputMode')} className="inline-flex shrink-0 rounded-xl bg-subtle p-1">
          {['percent', 'letter'].map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={inputMode === m}
              onClick={() => setMode(m)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
                inputMode === m ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {t(`study.gpa.mode.${m}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Итоги */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label htmlFor="gpa-semester" className="text-xs text-muted">{t('study.gpa.semester')}</label>
        <select id="gpa-semester" value={activeSemester} onChange={(e) => setSemester(e.target.value)} className="h-9 rounded-xl border border-line bg-card px-2 text-sm" data-testid="gpa-semester">
          <option value="all">{t('study.gpa.allSemesters')}</option>
          {semesters.map((s) => <option key={s} value={s}>{t('study.gpa.semesterN', { value: s })}</option>)}
        </select>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-brand-soft p-3 text-brand-ink">
          <p className="text-xs opacity-80">{activeSemester === 'all' ? t('study.gpa.gpa') : t('study.gpa.semesterGpa')}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl" data-testid="gpa-value">{gpa === null ? '—' : gpa.toFixed(2)}</p>
        </div>
        <div className="rounded-xl bg-subtle p-3">
          <p className="text-xs text-muted">{t('study.gpa.cumulative')}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl" data-testid="gpa-cumulative">{cumulative.gpa === null ? '—' : cumulative.gpa.toFixed(2)}</p>
        </div>
        <div className="rounded-xl bg-subtle p-3">
          <p className="text-xs text-muted">{t('study.gpa.totalCredits')}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">{fmt(credits)}</p>
        </div>
        <div className="rounded-xl bg-subtle p-3">
          <p className="text-xs text-muted">{t('study.gpa.coursesCounted')}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">{counted}</p>
        </div>
      </div>

      {/* Таблица */}
      <div className="mt-5">
        <div className="hidden gap-3 px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-muted lg:grid lg:grid-cols-[minmax(0,1fr)_72px_116px_108px_auto_40px]">
          <span>{t('study.gpa.course')}</span>
          <span>{t('study.gpa.credits')}</span>
          <span>{inputMode === 'percent' ? t('study.gpa.percent') : t('study.gpa.letter')}</span>
          <span>{t('study.gpa.result')}</span>
          <span />
          <span />
        </div>

        <ul className="space-y-3 lg:space-y-2">
          {list.map((c, index) => {
            const grade = gradeForCourse(c, inputMode);
            const score = parseNum(c.score);
            const scoreInvalid = inputMode === 'percent' && c.score !== '' && (score === null || score < 0 || score > 100);
            const cr = parseNum(c.credits);
            const creditsInvalid = c.credits !== '' && (cr === null || cr <= 0);
            return (
              <li
                key={c.id}
                className="grid grid-cols-2 gap-3 rounded-xl border border-line p-3 lg:grid-cols-[minmax(0,1fr)_72px_116px_108px_auto_40px] lg:items-center lg:border-0 lg:p-0"
              >
                <div className="col-span-2 min-w-0 lg:col-span-1">
                  <label htmlFor={`c-name-${c.id}`} className={labelClass}>{t('study.gpa.course')}</label>
                  <input
                    id={`c-name-${c.id}`}
                    value={c.name}
                    maxLength={60}
                    onChange={(e) => update(c.id, { name: e.target.value })}
                    placeholder={t('study.gpa.coursePlaceholder', { value: index + 1 })}
                    className={inputClass}
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor={`c-cr-${c.id}`} className={labelClass}>{t('study.gpa.credits')}</label>
                  <input
                    id={`c-cr-${c.id}`}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.5"
                    value={c.credits}
                    onChange={(e) => update(c.id, { credits: e.target.value })}
                    aria-invalid={creditsInvalid}
                    className={`${inputClass} ${creditsInvalid ? 'border-red-500' : ''}`}
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor={`c-gr-${c.id}`} className={labelClass}>
                    {inputMode === 'percent' ? t('study.gpa.percent') : t('study.gpa.letter')}
                  </label>
                  {c.useParts ? (
                    <p id={`c-gr-${c.id}`} className="flex h-10 items-center text-sm tabular-nums text-muted" data-testid="parts-total">
                      {(() => { const total = computePartsTotal(c); return total.percent === null ? '—' : `${fmt(total.percent)}%${total.complete ? '' : ' *'}`; })()}
                    </p>
                  ) : inputMode === 'percent' ? (
                    <input
                      id={`c-gr-${c.id}`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="100"
                      value={c.score}
                      onChange={(e) => update(c.id, { score: e.target.value })}
                      placeholder="0–100"
                      aria-invalid={scoreInvalid}
                      className={`${inputClass} ${scoreInvalid ? 'border-red-500' : ''}`}
                    />
                  ) : (
                    <select
                      id={`c-gr-${c.id}`}
                      value={c.letter}
                      onChange={(e) => update(c.id, { letter: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">—</option>
                      {GRADE_SCALE.map((g) => (
                        <option key={g.letter} value={g.letter}>{g.letter} ({g.points.toFixed(2)})</option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="col-span-2 flex items-center justify-between gap-2 lg:col-span-1 lg:contents">
                  <div className="min-w-0 text-sm tabular-nums">
                    <span className="mr-2 text-xs text-muted lg:hidden">{t('study.gpa.result')}:</span>
                    {grade ? (
                      <span className="font-semibold">
                        {grade.letter} · {grade.points.toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => { if (!c.useParts) { update(c.id, { useParts: true, parts: c.parts || defaultParts() }); openPanel(c.id); } else togglePanel(c.id); }}
                    aria-expanded={Boolean(c.useParts) && open.has(c.id)}
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-line px-2.5 text-xs font-medium text-muted hover:border-brand hover:text-brand"
                    data-testid="parts-toggle"
                  >
                    {t('study.gpa.parts.toggle')}
                    <ChevronDown size={14} className={c.useParts && open.has(c.id) ? 'rotate-180' : ''} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(c.id)}
                    aria-label={t('study.gpa.removeCourse')}
                    title={t('study.gpa.removeCourse')}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
                {c.useParts && open.has(c.id) && (
                  <div className="col-span-2 rounded-xl bg-subtle p-3 lg:col-span-full" data-testid="parts-panel">
                    <div className="grid grid-cols-[minmax(0,1fr)_88px_88px] items-center gap-2 text-xs">
                      <span className="font-semibold uppercase tracking-wide text-muted">{t('study.gpa.parts.component')}</span>
                      <span className="font-semibold uppercase tracking-wide text-muted">{t('study.gpa.parts.score')}</span>
                      <span className="font-semibold uppercase tracking-wide text-muted">{t('study.gpa.parts.weight')}</span>
                      {PART_IDS.map((id) => {
                        const part = c.parts?.[id] || { score: '', weight: '' };
                        const s = parseNum(part.score);
                        const bad = part.score !== '' && (s === null || s < 0 || s > 100);
                        return (
                          <div key={id} className="contents">
                            <label htmlFor={`p-${id}-${c.id}`} className="min-w-0 break-words text-sm">{t(`study.gpa.parts.${id}`)}</label>
                            <input id={`p-${id}-${c.id}`} type="number" inputMode="decimal" min="0" max="100" value={part.score} onChange={(e) => updatePart(c, id, { score: e.target.value })} placeholder="0–100" aria-invalid={bad} className={`${inputClass} ${bad ? 'border-red-500' : ''}`} data-testid={`part-${id}`} />
                            <input aria-label={t('study.gpa.parts.weightOf', { value: t(`study.gpa.parts.${id}`) })} type="number" inputMode="decimal" min="0" max="100" value={part.weight} onChange={(e) => updatePart(c, id, { weight: e.target.value })} className={inputClass} />
                          </div>
                        );
                      })}
                    </div>
                    {(() => {
                      const total = computePartsTotal(c);
                      const sumW = PART_IDS.reduce((s, id) => s + (parseNum(c.parts?.[id]?.weight) || 0), 0);
                      return (
                        <div className="mt-2 space-y-1 text-xs text-muted">
                          <p className="tabular-nums">{t('study.gpa.parts.weightSum', { value: fmt(sumW) })}{sumW !== 100 && sumW > 0 ? ` · ${t('study.gpa.parts.normalized')}` : ''}</p>
                          {!total.complete && total.percent !== null && <p>{t('study.gpa.parts.partial')}</p>}
                          <button type="button" onClick={() => update(c.id, { useParts: false })} className="text-brand hover:underline">{t('study.gpa.parts.off')}</button>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {list.length === 0 && <p className="py-6 text-center text-sm text-muted">{t('study.gpa.empty')}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={add}
            className="inline-flex items-center gap-2 rounded-xl border border-dashed border-line px-4 py-2 text-sm font-medium text-muted transition hover:border-brand hover:text-brand"
          >
            <Plus size={16} aria-hidden="true" />
            {t('study.gpa.addCourse')}
          </button>
          {list.length > 0 && (
            <button type="button" onClick={() => setCourses([])} className="text-sm text-muted hover:text-red-500">
              {t('study.gpa.clear')}
            </button>
          )}
        </div>
      </div>

      <details className="mt-5 rounded-xl bg-subtle px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium">{t('study.gpa.scale')}</summary>
        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-xs tabular-nums sm:grid-cols-3">
          {GRADE_SCALE.map((g, i) => (
            <div key={g.letter} className="flex justify-between gap-2">
              <span className="font-semibold">{g.letter}</span>
              <span className="text-muted">
                {g.min}–{i === 0 ? 100 : GRADE_SCALE[i - 1].min - 1}% · {g.points.toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

/* ===================== Калькулятор экзамена ===================== */

const RESULT_STYLE = {
  possible: { box: 'border-brand bg-brand-soft text-brand-ink', Icon: Info },
  guaranteed: {
    box: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  impossible: {
    box: 'border-red-300 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300',
    Icon: XCircle,
  },
};

function ExamSection() {
  const { t } = useTranslation();
  const [form, setForm] = useLocalStorageState('studentos-exam-calc', { rk1: '', rk2: '', target: '70' });
  const values = { rk1: form?.rk1 ?? '', rk2: form?.rk2 ?? '', target: form?.target ?? '70' };
  const setField = (key, value) => setForm({ ...values, [key]: value });

  const rk1 = parseNum(values.rk1);
  const rk2 = parseNum(values.rk2);
  const target = parseNum(values.target);
  const inRange = (n) => n !== null && n >= 0 && n <= 100;
  const invalid = {
    rk1: values.rk1 !== '' && !inRange(rk1),
    rk2: values.rk2 !== '' && !inRange(rk2),
    target: values.target !== '' && !inRange(target),
  };
  const ready = inRange(rk1) && inRange(rk2) && inRange(target);
  const result = ready ? computeExam(rk1, rk2, target) : null;

  const fields = [
    { key: 'rk1', label: t('study.exam.rk1', { value: EXAM_WEIGHTS.rk1 * 100 }) },
    { key: 'rk2', label: t('study.exam.rk2', { value: EXAM_WEIGHTS.rk2 * 100 }) },
    { key: 'target', label: t('study.exam.target') },
  ];

  let message = null;
  if (result) {
    if (result.status === 'guaranteed') message = t('study.exam.guaranteed', { target: fmt(target) });
    else if (result.status === 'impossible') message = t('study.exam.impossible', { max: fmt(result.max) });
    else message = t('study.exam.needed');
  }
  const style = result ? RESULT_STYLE[result.status] : null;

  return (
    <section className="card p-5 sm:p-6">
      <h3 className="journal-heading break-words font-serif text-xl font-bold">{t('study.exam.title')}</h3>
      <p className="mt-1 text-sm text-muted">
        {t('study.exam.subtitle', {
          rk1: EXAM_WEIGHTS.rk1 * 100,
          rk2: EXAM_WEIGHTS.rk2 * 100,
          exam: EXAM_WEIGHTS.exam * 100,
        })}
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {fields.map(({ key, label }) => (
          <div key={key} className="min-w-0">
            <label htmlFor={`exam-${key}`} className="mb-1.5 block text-xs font-semibold leading-tight text-muted">
              {label}
            </label>
            <input
              id={`exam-${key}`}
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              step="any"
              value={values[key]}
              onChange={(e) => setField(key, e.target.value)}
              placeholder="0–100"
              aria-invalid={invalid[key]}
              className={`${inputClass} ${invalid[key] ? 'border-red-500' : ''}`}
            />
            {invalid[key] && <p className="mt-1 text-xs text-red-500">{t('study.exam.rangeError')}</p>}
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">{t('study.exam.presets')}:</span>
        {TARGET_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setField('target', String(p))}
            aria-pressed={values.target === String(p)}
            className={`rounded-full border px-3 py-1 text-xs font-medium tabular-nums transition ${
              values.target === String(p)
                ? 'border-brand bg-brand-soft text-brand-ink'
                : 'border-line text-muted hover:border-brand hover:text-brand'
            }`}
          >
            {p}%
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-5">
        {result ? (
          <div className={`flex items-start gap-3 rounded-xl border p-4 ${style.box}`}>
            <style.Icon size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="break-words font-medium">{message}</p>
              {result.status === 'possible' && (
                <p className="mt-1 text-3xl font-bold tabular-nums">{fmt(result.rounded)}%</p>
              )}
              {result.status === 'possible' && result.rounded > 90 && (
                <p className="mt-1 flex items-center gap-1.5 text-sm opacity-90">
                  <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
                  {t('study.exam.hard')}
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="rounded-xl bg-subtle px-4 py-3 text-sm text-muted">{t('study.exam.fillIn')}</p>
        )}
      </div>

      {/* Что нужно на экзамене для каждой оценки */}
      {inRange(rk1) && inRange(rk2) && (
        <div className="mt-5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">{t('study.exam.byGrade')}</h4>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {GRADE_SCALE.filter((g) => g.min > 0).map((g) => {
              const r = computeExam(rk1, rk2, g.min);
              const label =
                r.status === 'guaranteed' ? '✓' : r.status === 'impossible' ? '✕' : `${fmt(r.rounded)}%`;
              return (
                <div
                  key={g.letter}
                  className={`flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2 text-xs tabular-nums ${
                    r.status === 'impossible' ? 'opacity-50' : ''
                  }`}
                >
                  <span className="font-semibold">{g.letter} · {g.min}%</span>
                  <span className="font-medium">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className="mt-4 flex items-start gap-2 text-xs text-muted">
        <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>{t('study.exam.disclaimer')}</span>
      </p>
    </section>
  );
}

export default function GpaCalculator() {
  return (
    <div className="grid gap-6 2xl:grid-cols-2 2xl:items-start">
      <GpaSection />
      <ExamSection />
    </div>
  );
}

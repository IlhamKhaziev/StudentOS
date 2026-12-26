import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { Field, TextInput, inputClass } from './FormParts';
import { LIMITS, STATUSES, newStage, safeUrl } from '../careerUtils';
import { todayISO } from '../../../utils/date';
import { uid } from '../../../utils/id';

export default function ApplicationModal({ application, onSave, onDelete, onClose }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => ({
    company: application?.company ?? '',
    position: application?.position ?? '',
    link: application?.link ?? '',
    salary: application?.salary ?? '',
    date: application?.date ?? todayISO(),
    status: application?.status ?? 'applied',
    notes: application?.notes ?? '',
    testLink: application?.testLink ?? '',
    testDeadline: application?.testDeadline ?? '',
    interviewNotes: application?.interviewNotes ?? '',
  }));
  const [stages, setStages] = useState(() => application?.stages ?? []);
  const setStage = (id, patch) => setStages((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const [errors, setErrors] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.company.trim()) next.company = t('career.errors.companyRequired');
    if (!form.position.trim()) next.position = t('career.errors.positionRequired');
    if (form.link.trim() && !safeUrl(form.link)) next.link = t('career.errors.badUrl');
    if (form.testLink.trim() && !safeUrl(form.testLink)) next.testLink = t('career.errors.badUrl');
    setErrors(next);
    if (Object.keys(next).length) return;
    // Если статус изменили в форме — фиксируем этап автоматически.
    const nextStages = form.status !== (application?.status ?? null) && !stages.some((x) => x.status === form.status && x.date === form.date) && (application || stages.length === 0)
      ? [...stages, newStage(form.status, todayISO())] : stages;
    onSave({
      id: application?.id ?? uid(),
      createdAt: application?.createdAt ?? new Date().toISOString(),
      ...form,
      company: form.company.trim(),
      position: form.position.trim(),
      link: form.link.trim() ? safeUrl(form.link) : '',
      salary: form.salary.trim(),
      notes: form.notes.trim(),
      testLink: form.testLink.trim() ? safeUrl(form.testLink) : '',
      interviewNotes: form.interviewNotes.trim(),
      stages: nextStages,
    });
  };

  return (
    <Modal
      title={application ? t('career.apps.editTitle') : t('career.apps.addTitle')}
      onClose={onClose}
      onSubmit={submit}
      footer={(
        <>
          {application ? (
            confirmDelete ? (
              <button type="button" onClick={() => onDelete(application.id)} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">{t('career.apps.confirmDelete')}</button>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="rounded-xl px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">{t('career.apps.delete')}</button>
            )
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-muted hover:bg-subtle hover:text-ink">{t('study.common.cancel')}</button>
            <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900">{t('study.common.save')}</button>
          </div>
        </>
      )}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="app-company" label={t('career.apps.company')} error={errors.company}><TextInput id="app-company" value={form.company} maxLength={LIMITS.short} onChange={set('company')} /></Field>
        <Field id="app-position" label={t('career.apps.position')} error={errors.position}><TextInput id="app-position" value={form.position} maxLength={LIMITS.short} onChange={set('position')} /></Field>
        <Field id="app-link" label={t('career.apps.link')} error={errors.link} className="sm:col-span-2"><TextInput id="app-link" value={form.link} maxLength={300} onChange={set('link')} placeholder="https://…" /></Field>
        <Field id="app-salary" label={t('career.apps.salary')}><TextInput id="app-salary" value={form.salary} maxLength={80} onChange={set('salary')} /></Field>
        <Field id="app-date" label={t('career.apps.date')}><input id="app-date" type="date" value={form.date} onChange={(e) => set('date')(e.target.value)} className={inputClass} /></Field>
        <Field id="app-status" label={t('career.apps.status')} className="sm:col-span-2">
          <select id="app-status" value={form.status} onChange={(e) => set('status')(e.target.value)} className={inputClass}>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`career.statuses.${s}`)}</option>)}
          </select>
        </Field>
        <Field id="app-test-link" label={t('career.apps.testLink')} error={errors.testLink}><TextInput id="app-test-link" value={form.testLink} maxLength={300} onChange={set('testLink')} placeholder="https://…" /></Field>
        <Field id="app-test-deadline" label={t('career.apps.testDeadline')}><input id="app-test-deadline" type="date" value={form.testDeadline} onChange={(e) => set('testDeadline')(e.target.value)} className={inputClass} /></Field>
        <Field id="app-interview" label={t('career.apps.interviewNotes')} className="sm:col-span-2">
          <textarea id="app-interview" rows={3} maxLength={LIMITS.long} value={form.interviewNotes} onChange={(e) => set('interviewNotes')(e.target.value)} className={`${inputClass} resize-y`} />
        </Field>
        <div className="sm:col-span-2" data-testid="app-stages">
          <span className="mb-1 block text-xs font-medium text-muted">{t('career.apps.stages.title')}</span>
          {stages.length === 0 ? <p className="text-xs text-muted">{t('career.apps.stages.empty')}</p> : (
            <ul className="space-y-2">
              {stages.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2">
                  <select aria-label={t('career.apps.status')} value={s.status} onChange={(e) => setStage(s.id, { status: e.target.value })} className={`${inputClass} w-auto`}>
                    {STATUSES.map((x) => <option key={x} value={x}>{t(`career.statuses.${x}`)}</option>)}
                  </select>
                  <input type="date" aria-label={t('career.apps.date')} value={s.date} onChange={(e) => setStage(s.id, { date: e.target.value })} className={`${inputClass} w-auto`} />
                  <input type="text" aria-label={t('career.apps.stages.note')} placeholder={t('career.apps.stages.note')} maxLength={300} value={s.note} onChange={(e) => setStage(s.id, { note: e.target.value })} className={`${inputClass} min-w-[140px] flex-1`} />
                  <button type="button" onClick={() => setStages((a) => a.filter((x) => x.id !== s.id))} aria-label={t('career.builder.remove')} className="rounded-lg px-2 py-1 text-xs text-muted hover:text-red-500">✕</button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={() => setStages((a) => [...a, newStage(form.status, todayISO())])} className="mt-2 rounded-xl border border-line px-3 py-1.5 text-xs font-medium hover:bg-subtle">{t('career.apps.stages.add')}</button>
        </div>
        <Field id="app-notes" label={t('career.apps.notes')} className="sm:col-span-2">
          <textarea id="app-notes" rows={3} maxLength={LIMITS.long} value={form.notes} onChange={(e) => set('notes')(e.target.value)} className={`${inputClass} resize-y`} />
        </Field>
      </div>
    </Modal>
  );
}

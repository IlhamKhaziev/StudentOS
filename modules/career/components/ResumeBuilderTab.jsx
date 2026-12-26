import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown, ArrowUp, BookOpen, Briefcase, Check, Download, Eye, FolderGit2, GraduationCap, Languages,
  Award, Pencil, Plus, Printer, Sparkles, Trash2, User,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import TagInput from '../../files/components/TagInput';
import ResumePreview from './ResumePreview';
import ImportProjectsModal from './ImportProjectsModal';
import { Field, TextInput, inputClass } from './FormParts';
import {
  ACCENTS, LEVELS, LIMITS, MAX_SKILLS, TEMPLATES, getCompleteness, isEmail, newEducation, newExperience, newLanguage, newProject, safeUrl,
} from '../careerUtils';

function SheetFrame({ children }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const [state, setState] = useState({ scale: 1, height: 0 });

  useEffect(() => {
    const update = () => {
      if (!outer.current || !inner.current) return;
      const scale = Math.max(0.1, Math.min(1, outer.current.clientWidth / inner.current.offsetWidth));
      setState({ scale, height: inner.current.offsetHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(outer.current);
    ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outer} className="w-full overflow-hidden rounded-xl bg-subtle/60" style={{ height: state.height * state.scale || undefined }}>
      <div ref={inner} className="paper-sheet" style={{ width: '210mm', transform: `scale(${state.scale})`, transformOrigin: 'top left' }}>{children}</div>
    </div>
  );
}

function Section({ icon: Icon, title, action, children }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex min-w-0 items-center gap-2 font-serif text-base font-bold"><Icon size={16} className="shrink-0 text-brand" aria-hidden="true" /><span className="break-words">{title}</span></h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function ItemCard({ index, count, label, onMove, onRemove, children }) {
  const { t } = useTranslation();
  const btn = 'rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent';
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted">{label} {index + 1}</span>
        <div className="flex items-center">
          <button type="button" disabled={index === 0} onClick={() => onMove(-1)} aria-label={t('career.builder.moveUp')} className={btn}><ArrowUp size={15} aria-hidden="true" /></button>
          <button type="button" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={t('career.builder.moveDown')} className={btn}><ArrowDown size={15} aria-hidden="true" /></button>
          <button type="button" onClick={onRemove} aria-label={t('career.builder.remove')} className={`${btn} hover:!text-red-500`}><Trash2 size={15} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

const addBtn = 'inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-medium hover:bg-subtle';

export default function ResumeBuilderTab({ resume, setResume, certificates = [], setCertificates, goCertificates, notify }) {
  const { t } = useTranslation();
  const [view, setView] = useState('edit');
  const [importOpen, setImportOpen] = useState(false);
  const { personal: p } = resume;
  const completeness = getCompleteness(resume);

  // Печать: на время жизни вкладки скрываем всё приложение и показываем отдельную копию листа (см. index.css).
  useEffect(() => {
    document.body.classList.add('print-resume');
    // Имя файла при «Сохранить как PDF» берётся из заголовка страницы.
    let saved = null;
    const before = () => {
      saved = document.title;
      const name = (resume.personal.fullName || t('career.preview.namePlaceholder')).trim();
      document.title = `${name} — ${t('career.export.fileSuffix')}`.replace(/[\\/:*?"<>|]/g, '');
    };
    const after = () => { if (saved !== null) { document.title = saved; saved = null; } };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      after();
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
      document.body.classList.remove('print-resume');
    };
  }, [resume.personal.fullName, t]);
  const resumeCerts = certificates.filter((c) => c.inResume);
  const toggleCert = (id) => setCertificates((prev) => prev.map((c) => (c.id === id ? { ...c, inResume: !c.inResume } : c)));
  const setOption = (key) => setResume((r) => ({ ...r, options: { ...r.options, [key]: !r.options[key] } }));

  const setPersonal = (key, value) => setResume((r) => ({ ...r, personal: { ...r.personal, [key]: value } }));
  const setTop = (key, value) => setResume((r) => ({ ...r, [key]: value }));
  const updateItem = (list, id, key, value) => setResume((r) => ({ ...r, [list]: r[list].map((x) => (x.id === id ? { ...x, [key]: value } : x)) }));
  const addItem = (list, factory) => setResume((r) => ({ ...r, [list]: [...r[list], factory()] }));
  const removeItem = (list, id) => setResume((r) => ({ ...r, [list]: r[list].filter((x) => x.id !== id) }));
  const moveItem = (list, id, dir) => setResume((r) => {
    const arr = [...r[list]];
    const i = arr.findIndex((x) => x.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return r;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    return { ...r, [list]: arr };
  });

  const importProjects = (tasks) => {
    setResume((r) => ({
      ...r,
      projects: [
        ...r.projects,
        ...tasks.map((x) => ({ ...newProject(), title: x.title, description: x.description, subject: x.subject, sourceTaskId: x.id })),
      ],
    }));
    setImportOpen(false);
    notify(t('career.notices.imported', { value: tasks.length }));
  };

  const urlError = (v) => (v.trim() && !safeUrl(v) ? t('career.errors.badUrl') : '');
  const emailError = p.email.trim() && !isEmail(p.email) ? t('career.errors.badEmail') : '';
  const common = (list, item, i, label, fields) => (
    <ItemCard key={item.id} index={i} count={resume[list].length} label={label} onMove={(d) => moveItem(list, item.id, d)} onRemove={() => removeItem(list, item.id)}>{fields}</ItemCard>
  );
  const dates = (list, item) => (
    <div className="grid grid-cols-2 gap-3 sm:col-span-2">
      <Field id={`${list}-s-${item.id}`} label={t('career.fields.start')}><TextInput id={`${list}-s-${item.id}`} value={item.start} maxLength={20} onChange={(v) => updateItem(list, item.id, 'start', v)} placeholder="2023" /></Field>
      <Field id={`${list}-e-${item.id}`} label={t('career.fields.end')}><TextInput id={`${list}-e-${item.id}`} value={item.end} maxLength={20} onChange={(v) => updateItem(list, item.id, 'end', v)} placeholder={t('career.fields.endHint')} /></Field>
    </div>
  );
  const textarea = (list, item, rows = 3) => (
    <Field id={`${list}-d-${item.id}`} label={t('career.fields.description')} className="sm:col-span-2">
      <textarea id={`${list}-d-${item.id}`} rows={rows} maxLength={LIMITS.long} value={item.description} onChange={(e) => updateItem(list, item.id, 'description', e.target.value)} className={`${inputClass} resize-y`} />
    </Field>
  );

  const importedIds = resume.projects.map((x) => x.sourceTaskId).filter(Boolean);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t('career.builder.viewSwitch')} className="inline-flex rounded-xl bg-subtle p-1 xl:hidden">
          {[{ id: 'edit', icon: Pencil }, { id: 'preview', icon: Eye }].map(({ id, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${view === id ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
              <Icon size={15} aria-hidden="true" />{t(`career.builder.view.${id}`)}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 dark:text-stone-900 xl:ml-auto">
          <Printer size={16} aria-hidden="true" />{t('career.builder.downloadPdf')}
        </button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] xl:items-start">
        {/* ---------- Редактор ---------- */}
        <div className={`min-w-0 space-y-4 ${view === 'edit' ? '' : 'hidden xl:block xl:space-y-4'}`}>
          <section className="card p-4 sm:p-5" aria-labelledby="completeness-title">
            <div className="flex items-center justify-between gap-3">
              <h3 id="completeness-title" className="text-sm font-semibold">{t('career.completeness.title')}</h3>
              <span className="text-sm font-semibold text-brand">{completeness.percent}%</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuenow={completeness.percent} aria-valuemin={0} aria-valuemax={100} aria-label={t('career.completeness.title')}>
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${completeness.percent}%` }} />
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {completeness.checks.map((c) => (
                <li key={c.id} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs ${c.done ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200' : 'bg-subtle text-muted'}`}>
                  {c.done && <Check size={12} aria-hidden="true" />}{t(`career.completeness.checks.${c.id}`)}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">
              {completeness.percent === 100 ? t('career.completeness.complete') : t('career.completeness.missing', { items: completeness.checks.filter((c) => !c.done).map((c) => t(`career.completeness.tips.${c.id}`)).join('; ') })}
            </p>
          </section>

          <Section icon={Sparkles} title={t('career.settings.title')}>
            <div className="space-y-3">
              <div>
                <span className="mb-1 block text-xs font-medium text-muted">{t('career.settings.template')}</span>
                <div role="radiogroup" aria-label={t('career.settings.template')} className="grid grid-cols-2 gap-2">
                  {TEMPLATES.map((id) => (
                    <button key={id} type="button" role="radio" aria-checked={resume.template === id} onClick={() => setTop('template', id)}
                      className={`rounded-xl border px-3 py-2 text-left text-sm ${resume.template === id ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line hover:bg-subtle'}`}>
                      <span className="block font-medium">{t(`career.settings.templates.${id}`)}</span>
                      <span className="block text-xs text-muted">{t(`career.settings.templateHints.${id}`)}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1 block text-xs font-medium text-muted">{t('career.settings.accent')}</span>
                <div role="radiogroup" aria-label={t('career.settings.accent')} className="flex flex-wrap gap-2">
                  {ACCENTS.map((c) => (
                    <button key={c} type="button" role="radio" aria-checked={resume.accent === c} aria-label={c} onClick={() => setTop('accent', c)}
                      className={`flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 ring-offset-card ${resume.accent === c ? 'ring-2 ring-ink' : ''}`} style={{ backgroundColor: c }}>
                      {resume.accent === c && <Check size={14} className="text-white" aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          <Section icon={User} title={t('career.sections.personal')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="p-name" label={t('career.fields.fullName')}><TextInput id="p-name" value={p.fullName} maxLength={LIMITS.short} onChange={(v) => setPersonal('fullName', v)} autoComplete="name" /></Field>
              <Field id="p-pos" label={t('career.fields.position')}><TextInput id="p-pos" value={p.position} maxLength={LIMITS.short} onChange={(v) => setPersonal('position', v)} /></Field>
              <Field id="p-city" label={t('career.fields.city')}><TextInput id="p-city" value={p.city} maxLength={LIMITS.short} onChange={(v) => setPersonal('city', v)} /></Field>
              <Field id="p-phone" label={t('career.fields.phone')}><TextInput id="p-phone" type="tel" value={p.phone} maxLength={40} onChange={(v) => setPersonal('phone', v)} autoComplete="tel" /></Field>
              <Field id="p-email" label={t('career.fields.email')} error={emailError} className="sm:col-span-2"><TextInput id="p-email" type="email" value={p.email} maxLength={LIMITS.short} onChange={(v) => setPersonal('email', v)} autoComplete="email" /></Field>
              <Field id="p-gh" label="GitHub" error={urlError(p.github)}><TextInput id="p-gh" value={p.github} maxLength={300} onChange={(v) => setPersonal('github', v)} placeholder="github.com/username" /></Field>
              <Field id="p-li" label="LinkedIn" error={urlError(p.linkedin)}><TextInput id="p-li" value={p.linkedin} maxLength={300} onChange={(v) => setPersonal('linkedin', v)} placeholder="linkedin.com/in/username" /></Field>
              <Field id="p-about" label={t('career.fields.about')} className="sm:col-span-2">
                <textarea id="p-about" rows={4} maxLength={LIMITS.about} value={p.about} onChange={(e) => setPersonal('about', e.target.value)} className={`${inputClass} resize-y`} />
                <p className="mt-1 text-right text-xs text-muted">{p.about.length}/{LIMITS.about}</p>
              </Field>
            </div>
          </Section>

          <Section icon={GraduationCap} title={t('career.sections.education')} action={<button type="button" onClick={() => addItem('education', newEducation)} className={addBtn}><Plus size={14} aria-hidden="true" />{t('career.builder.add')}</button>}>
            <div className="space-y-3">
              {resume.education.length === 0 && <p className="text-sm text-muted">{t('career.builder.emptyList')}</p>}
              {resume.education.map((x, i) => common('education', x, i, t('career.sections.educationItem'), (
                <>
                  <Field id={`edu-sc-${x.id}`} label={t('career.fields.school')}><TextInput id={`edu-sc-${x.id}`} value={x.school} onChange={(v) => updateItem('education', x.id, 'school', v)} /></Field>
                  <Field id={`edu-dg-${x.id}`} label={t('career.fields.degree')}><TextInput id={`edu-dg-${x.id}`} value={x.degree} onChange={(v) => updateItem('education', x.id, 'degree', v)} /></Field>
                  {dates('education', x)}{textarea('education', x, 2)}
                </>
              )))}
            </div>
          </Section>

          <Section icon={Briefcase} title={t('career.sections.experience')} action={<button type="button" onClick={() => addItem('experience', newExperience)} className={addBtn}><Plus size={14} aria-hidden="true" />{t('career.builder.add')}</button>}>
            <div className="space-y-3">
              {resume.experience.length === 0 && <p className="text-sm text-muted">{t('career.builder.emptyList')}</p>}
              {resume.experience.map((x, i) => common('experience', x, i, t('career.sections.experienceItem'), (
                <>
                  <Field id={`exp-co-${x.id}`} label={t('career.fields.company')}><TextInput id={`exp-co-${x.id}`} value={x.company} onChange={(v) => updateItem('experience', x.id, 'company', v)} /></Field>
                  <Field id={`exp-ro-${x.id}`} label={t('career.fields.role')}><TextInput id={`exp-ro-${x.id}`} value={x.role} onChange={(v) => updateItem('experience', x.id, 'role', v)} /></Field>
                  {dates('experience', x)}{textarea('experience', x)}
                </>
              )))}
            </div>
          </Section>

          <Section icon={FolderGit2} title={t('career.sections.projects')} action={(
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setImportOpen(true)} className={`${addBtn} border-brand/40 bg-brand-soft text-brand-ink`}><BookOpen size={14} aria-hidden="true" />{t('career.builder.importFromStudy')}</button>
              <button type="button" onClick={() => addItem('projects', newProject)} className={addBtn}><Plus size={14} aria-hidden="true" />{t('career.builder.add')}</button>
            </div>
          )}>
            <div className="space-y-3">
              {resume.projects.length === 0 && <p className="text-sm text-muted">{t('career.builder.emptyList')}</p>}
              {resume.projects.map((x, i) => common('projects', x, i, t('career.sections.projectsItem'), (
                <>
                  <Field id={`pr-t-${x.id}`} label={t('career.fields.projectTitle')}><TextInput id={`pr-t-${x.id}`} value={x.title} onChange={(v) => updateItem('projects', x.id, 'title', v)} /></Field>
                  <Field id={`pr-s-${x.id}`} label={t('career.fields.subject')}><TextInput id={`pr-s-${x.id}`} value={x.subject} maxLength={LIMITS.short} onChange={(v) => updateItem('projects', x.id, 'subject', v)} /></Field>
                  <Field id={`pr-l-${x.id}`} label={t('career.fields.link')} error={urlError(x.link)} className="sm:col-span-2"><TextInput id={`pr-l-${x.id}`} value={x.link} maxLength={300} onChange={(v) => updateItem('projects', x.id, 'link', v)} placeholder="github.com/…" /></Field>
                  {textarea('projects', x)}
                  {x.sourceTaskId && <p className="text-xs text-muted sm:col-span-2">{t('career.builder.fromStudy')}</p>}
                </>
              )))}
            </div>
          </Section>

          <Section icon={Award} title={t('career.sections.certificates')} action={<button type="button" onClick={goCertificates} className={addBtn}>{t('career.certs.manage')}</button>}>
            {certificates.length === 0 ? <p className="text-sm text-muted">{t('career.certs.builderEmpty')}</p> : (
              <ul className="space-y-1.5" data-testid="resume-certs">
                {certificates.map((c) => (
                  <li key={c.id}>
                    <label className="flex cursor-pointer items-start gap-2 rounded-lg px-1 py-1 text-sm hover:bg-subtle">
                      <input type="checkbox" checked={c.inResume} onChange={() => toggleCert(c.id)} className="mt-1 h-4 w-4 shrink-0 accent-brand" />
                      <span className="min-w-0 break-words">{c.title}{c.issuer && <span className="text-muted"> · {c.issuer}</span>}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={Printer} title={t('career.export.title')}>
            <div className="space-y-1.5" data-testid="export-options">
              {['projects', 'certificates'].map((k) => (
                <label key={k} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" checked={resume.options[k]} onChange={() => setOption(k)} data-testid={`export-${k}`} className="h-4 w-4 accent-brand" />{t(`career.export.${k}`)}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">{t('career.export.tip')}</p>
          </Section>

          <Section icon={Sparkles} title={t('career.sections.skills')}>
            <TagInput tags={resume.skills} onChange={(v) => setTop('skills', v)} id="skills-input" ariaLabel={t('career.sections.skills')} max={MAX_SKILLS} placeholder={t('career.builder.skillsPlaceholder')} removeKey="career.builder.removeSkill" />
            <p className="mt-1 text-xs text-muted">{t('career.builder.skillsHint', { value: MAX_SKILLS })}</p>
          </Section>

          <Section icon={Languages} title={t('career.sections.languages')} action={<button type="button" onClick={() => addItem('languages', newLanguage)} className={addBtn}><Plus size={14} aria-hidden="true" />{t('career.builder.add')}</button>}>
            <div className="space-y-2">
              {resume.languages.length === 0 && <p className="text-sm text-muted">{t('career.builder.emptyList')}</p>}
              {resume.languages.map((x) => (
                <div key={x.id} className="flex flex-wrap items-end gap-2">
                  <Field id={`lg-n-${x.id}`} label={t('career.fields.language')} className="min-w-[140px] flex-1"><TextInput id={`lg-n-${x.id}`} value={x.name} maxLength={60} onChange={(v) => updateItem('languages', x.id, 'name', v)} /></Field>
                  <Field id={`lg-l-${x.id}`} label={t('career.fields.level')} className="min-w-[140px] flex-1">
                    <select id={`lg-l-${x.id}`} value={x.level} onChange={(e) => updateItem('languages', x.id, 'level', e.target.value)} className={inputClass}>
                      {LEVELS.map((l) => <option key={l} value={l}>{t(`career.levels.${l}`)}</option>)}
                    </select>
                  </Field>
                  <button type="button" onClick={() => removeItem('languages', x.id)} aria-label={t('career.builder.remove')} className="mb-0.5 rounded-lg p-2 text-muted hover:bg-subtle hover:text-red-500"><Trash2 size={16} aria-hidden="true" /></button>
                </div>
              ))}
            </div>
          </Section>
        </div>

        {/* ---------- Предпросмотр ---------- */}
        <div className={`min-w-0 xl:sticky xl:top-0 ${view === 'preview' ? '' : 'hidden xl:block'}`}>
          <div className="mb-2 flex items-center gap-2 text-xs text-muted"><Download size={14} aria-hidden="true" />{t('career.builder.previewHint')}</div>
          <SheetFrame><ResumePreview resume={resume} certificates={resumeCerts} /></SheetFrame>
        </div>
      </div>

      {importOpen && <ImportProjectsModal importedIds={importedIds} onImport={importProjects} onClose={() => setImportOpen(false)} />}
      {createPortal(<div id="resume-print-root" aria-hidden="true"><ResumePreview resume={resume} certificates={resumeCerts} /></div>, document.body)}
    </div>
  );
}

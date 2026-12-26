import { getStorage } from '../../utils/storage';
import { uid } from '../../utils/id';

export const TEMPLATES = ['classic', 'modern'];
export const ACCENTS = ['#1c5e46', '#264f6f', '#9c5228', '#863434', '#a07a1c', '#2b2622'];
// Цвета прежних версий остаются допустимыми, чтобы сохранённые резюме не меняли вид.
const LEGACY_ACCENTS = ['#4f46e5', '#0ea5e9', '#059669', '#d97706', '#e11d48', '#7c3aed', '#0f172a'];
export const LEVELS = ['native', 'c2', 'c1', 'b2', 'b1', 'a2', 'a1'];
export const STATUSES = ['applied', 'test', 'interview', 'offer', 'rejected'];
export const MAX_SKILLS = 20;

export const STATUS_STYLES = {
  applied: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200',
  test: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
  interview: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200',
  offer: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200',
};

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
export const isEmail = (v) => EMAIL_RE.test(String(v ?? '').trim());

/**
 * Возвращает безопасный http(s)-адрес или пустую строку.
 * Схемы javascript:, data:, vbscript: и любые другие отклоняются; «github.com/user» дополняется до https://.
 */
export function safeUrl(raw) {
  const v = String(raw ?? '').trim();
  if (!v || v.length > 300 || /[\s\u0000-\u001f<>"']/.test(v)) return '';
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) && !/^[^/]+:\d+(\/|$)/.test(v);
  if (hasScheme && !/^https?:\/\//i.test(v)) return '';
  try {
    const url = new URL(hasScheme ? v : `https://${v}`);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    if (!url.hostname.includes('.')) return '';
    return url.href;
  } catch {
    return '';
  }
}

export function displayUrl(url) {
  return String(url ?? '').replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}

const str = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max);
const list = (v) => (Array.isArray(v) ? v : []);

export const LIMITS = { short: 120, medium: 200, long: 1200, about: 1500 };

export const newEducation = () => ({ id: uid(), school: '', degree: '', start: '', end: '', description: '' });
export const newExperience = () => ({ id: uid(), company: '', role: '', start: '', end: '', description: '' });
export const newProject = () => ({ id: uid(), title: '', description: '', subject: '', link: '', sourceTaskId: '' });
export const newStage = (status, date = '') => ({ id: uid(), status, date, note: '' });
export const newLanguage = () => ({ id: uid(), name: '', level: 'b1' });

// Приводит данные из localStorage к ожидаемой форме (на случай ручной правки или старых версий).
export function sanitizeResume(raw, fallback) {
  if (!raw || typeof raw !== 'object') return fallback;
  const p = raw.personal && typeof raw.personal === 'object' ? raw.personal : {};
  const id = (x) => (typeof x?.id === 'string' && x.id ? x.id : uid());
  return {
    template: TEMPLATES.includes(raw.template) ? raw.template : 'classic',
    accent: ACCENTS.includes(raw.accent) || LEGACY_ACCENTS.includes(raw.accent) ? raw.accent : ACCENTS[0],
    personal: {
      fullName: str(p.fullName, LIMITS.short), position: str(p.position, LIMITS.short), city: str(p.city, LIMITS.short),
      email: str(p.email, LIMITS.short), phone: str(p.phone, 40), github: str(p.github, 300), linkedin: str(p.linkedin, 300),
      about: str(p.about, LIMITS.about),
    },
    education: list(raw.education).map((x) => ({ id: id(x), school: str(x.school, LIMITS.medium), degree: str(x.degree, LIMITS.medium), start: str(x.start, 20), end: str(x.end, 20), description: str(x.description, LIMITS.long) })),
    experience: list(raw.experience).map((x) => ({ id: id(x), company: str(x.company, LIMITS.medium), role: str(x.role, LIMITS.medium), start: str(x.start, 20), end: str(x.end, 20), description: str(x.description, LIMITS.long) })),
    projects: list(raw.projects).map((x) => ({ id: id(x), title: str(x.title, LIMITS.medium), description: str(x.description, LIMITS.long), subject: str(x.subject, LIMITS.short), link: str(x.link, 300), sourceTaskId: str(x.sourceTaskId, 80) })),
    skills: list(raw.skills).map((x) => str(x, 24).trim()).filter(Boolean).slice(0, MAX_SKILLS),
    languages: list(raw.languages).map((x) => ({ id: id(x), name: str(x.name, 60), level: LEVELS.includes(x.level) ? x.level : 'b1' })),
    options: {
      projects: raw.options?.projects !== false,
      certificates: raw.options?.certificates !== false,
    },
  };
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeApplications(raw) {
  return list(raw)
    .filter((x) => x && typeof x === 'object')
    .map((x) => {
      const status = STATUSES.includes(x.status) ? x.status : 'applied';
      const date = ISO_RE.test(x.date) ? x.date : '';
      const stages = list(x.stages)
        .filter((s) => s && typeof s === 'object' && STATUSES.includes(s.status))
        .map((s) => ({ id: typeof s.id === 'string' && s.id ? s.id : uid(), status: s.status, date: ISO_RE.test(s.date) ? s.date : '', note: str(s.note, 300) }))
        .slice(0, 30);
      return {
        id: typeof x.id === 'string' && x.id ? x.id : uid(),
        company: str(x.company, LIMITS.short), position: str(x.position, LIMITS.short), link: str(x.link, 300),
        salary: str(x.salary, 80), date, status, notes: str(x.notes, LIMITS.long),
        testLink: str(x.testLink, 300), testDeadline: ISO_RE.test(x.testDeadline) ? x.testDeadline : '',
        interviewNotes: str(x.interviewNotes, LIMITS.long),
        stages,
        createdAt: typeof x.createdAt === 'string' ? x.createdAt : new Date().toISOString(),
      };
    });
}

// Сертификаты: метаданные (синхронизируются), сам файл лежит в IndexedDB этого устройства.
export const MAX_CERT_BYTES = 1024 * 1024 * 1024;
export const certBlobKey = (id) => `cert-${id}`;
export function sanitizeCertificates(raw) {
  return list(raw)
    .filter((x) => x && typeof x === 'object')
    .map((x) => {
      const f = x.file && typeof x.file === 'object' ? x.file : null;
      return {
        id: typeof x.id === 'string' && x.id ? x.id : uid(),
        title: str(x.title, LIMITS.medium), issuer: str(x.issuer, LIMITS.medium),
        date: str(x.date, 20), number: str(x.number, 120), link: str(x.link, 300), description: str(x.description, LIMITS.long),
        file: f && typeof f.name === 'string' ? { name: str(f.name, 200), size: Number(f.size) > 0 ? Number(f.size) : 0, mime: str(f.mime, 100), at: str(f.at, 40) } : null,
        inResume: x.inResume === true,
        createdAt: typeof x.createdAt === 'string' ? x.createdAt : new Date().toISOString(),
      };
    });
}

// Заполненность резюме: 5 критериев по 20 %.
export function getCompleteness(resume) {
  const p = resume.personal;
  const checks = [
    { id: 'contacts', done: Boolean(p.fullName.trim() && isEmail(p.email) && p.phone.trim()) },
    { id: 'about', done: p.about.trim().length >= 40 },
    { id: 'education', done: resume.education.some((x) => x.school.trim()) },
    { id: 'skills', done: resume.skills.length >= 3 },
    { id: 'projects', done: resume.projects.some((x) => x.title.trim()) },
  ];
  const percent = Math.round((checks.filter((c) => c.done).length / checks.length) * 100);
  return { percent, checks };
}

// Задачи из модуля «Учёба», отмеченные «в портфолио» и ещё не импортированные.
export function readPortfolioTasks(importedIds) {
  try {
    const tasks = JSON.parse(getStorage('studentos-study-tasks', '[]'));
    if (!Array.isArray(tasks)) return [];
    const taken = new Set(importedIds);
    return tasks
      .filter((x) => x && x.inPortfolio === true && typeof x.id === 'string' && !taken.has(x.id))
      .map((x) => ({ id: x.id, title: str(x.title, LIMITS.medium), description: str(x.description, LIMITS.long), subject: str(x.subject, LIMITS.short) }));
  } catch {
    return [];
  }
}

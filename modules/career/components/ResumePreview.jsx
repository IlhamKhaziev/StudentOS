import { Award, Github, Linkedin, Mail, MapPin, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { displayUrl, isEmail, safeUrl } from '../careerUtils';

// Лист резюме всегда светлый (фиксированные цвета): так же он выглядит при печати и в тёмной теме.

function useRange() {
  const { t } = useTranslation();
  return (item) => {
    const s = item.start?.trim();
    const e = item.end?.trim();
    if (!s && !e) return '';
    if (!s) return e;
    return `${s} — ${e || t('career.preview.present')}`;
  };
}

function buildContacts(p) {
  const link = (raw) => {
    const url = safeUrl(raw);
    return url ? { text: displayUrl(url), href: url } : { text: raw.trim(), href: '' };
  };
  return [
    p.email.trim() && { key: 'email', icon: Mail, text: p.email.trim(), href: isEmail(p.email) ? `mailto:${p.email.trim()}` : '' },
    p.phone.trim() && { key: 'phone', icon: Phone, text: p.phone.trim(), href: '' },
    p.city.trim() && { key: 'city', icon: MapPin, text: p.city.trim(), href: '' },
    p.github.trim() && { key: 'github', icon: Github, ...link(p.github) },
    p.linkedin.trim() && { key: 'linkedin', icon: Linkedin, ...link(p.linkedin) },
  ].filter(Boolean);
}

function Contacts({ items, accent, className = '' }) {
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-slate-600 ${className}`}>
      {items.map(({ key, icon: Icon, text, href }) => (
        <li key={key} className="flex min-w-0 items-center gap-1.5">
          <Icon size={12} style={{ color: accent }} aria-hidden="true" className="shrink-0" />
          {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="break-all">{text}</a> : <span className="break-all">{text}</span>}
        </li>
      ))}
    </ul>
  );
}

function Title({ children, accent, variant }) {
  if (variant === 'modern') {
    return (
      <h2 className="mb-2 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em]" style={{ color: accent }}>
        <span>{children}</span>
        <span className="h-px flex-1" style={{ backgroundColor: accent, opacity: 0.25 }} />
      </h2>
    );
  }
  return <h2 className="mb-2 border-b border-slate-300 pb-1 text-[11.5px] font-bold uppercase tracking-[0.12em] text-slate-800">{children}</h2>;
}

function Entry({ heading, sub, range, text, accent }) {
  return (
    <div className="break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="min-w-0 break-words text-[13px] font-semibold text-slate-900">{heading}</p>
        {range && <p className="shrink-0 text-[11px] text-slate-500">{range}</p>}
      </div>
      {sub && <p className="break-words text-[12px] font-medium" style={{ color: accent }}>{sub}</p>}
      {text && <p className="mt-1 whitespace-pre-line break-words text-[12px] leading-relaxed text-slate-700">{text}</p>}
    </div>
  );
}

export default function ResumePreview({ resume, certificates = [] }) {
  const { t } = useTranslation();
  const range = useRange();
  const { personal: p, accent, template } = resume;
  const modern = template === 'modern';
  const contacts = buildContacts(p);
  const variant = modern ? 'modern' : 'classic';

  const about = p.about.trim() && (
    <section><Title accent={accent} variant={variant}>{t('career.preview.about')}</Title>
      <p className="whitespace-pre-line break-words text-[12px] leading-relaxed text-slate-700">{p.about.trim()}</p></section>
  );
  const experience = resume.experience.some((x) => x.company.trim() || x.role.trim()) && (
    <section><Title accent={accent} variant={variant}>{t('career.preview.experience')}</Title>
      <div className="space-y-3">
        {resume.experience.filter((x) => x.company.trim() || x.role.trim()).map((x) => (
          <Entry key={x.id} heading={x.role.trim() || x.company.trim()} sub={x.role.trim() ? x.company.trim() : ''} range={range(x)} text={x.description.trim()} accent={accent} />
        ))}
      </div></section>
  );
  const education = resume.education.some((x) => x.school.trim()) && (
    <section><Title accent={accent} variant={variant}>{t('career.preview.education')}</Title>
      <div className="space-y-3">
        {resume.education.filter((x) => x.school.trim()).map((x) => (
          <Entry key={x.id} heading={x.school.trim()} sub={x.degree.trim()} range={range(x)} text={x.description.trim()} accent={accent} />
        ))}
      </div></section>
  );
  const projects = resume.options.projects && resume.projects.some((x) => x.title.trim()) && (
    <section><Title accent={accent} variant={variant}>{t('career.preview.projects')}</Title>
      <div className="space-y-3">
        {resume.projects.filter((x) => x.title.trim()).map((x) => {
          const url = safeUrl(x.link);
          return (
            <div key={x.id} className="break-inside-avoid">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <p className="break-words text-[13px] font-semibold text-slate-900">{x.title.trim()}</p>
                {x.subject.trim() && <span className="rounded bg-slate-100 px-1.5 py-px text-[10px] text-slate-600">{x.subject.trim()}</span>}
              </div>
              {x.description.trim() && <p className="mt-0.5 whitespace-pre-line break-words text-[12px] leading-relaxed text-slate-700">{x.description.trim()}</p>}
              {x.link.trim() && (url
                ? <a href={url} target="_blank" rel="noopener noreferrer" className="break-all text-[11px]" style={{ color: accent }}>{displayUrl(url)}</a>
                : <span className="break-all text-[11px] text-slate-500">{x.link.trim()}</span>)}
            </div>
          );
        })}
      </div></section>
  );
  const certs = certificates.filter((c) => c.title.trim());
  const certificatesBlock = resume.options.certificates && certs.length > 0 && (
    <section><Title accent={accent} variant={variant}>{t('career.preview.certificates')}</Title>
      <div className="space-y-2.5">
        {certs.map((c) => {
          const url = safeUrl(c.link);
          return (
            <div key={c.id} className="break-inside-avoid">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="min-w-0 break-words text-[12.5px] font-semibold text-slate-900"><Award size={11} className="mr-1 inline align-[-1px]" style={{ color: accent }} aria-hidden="true" />{c.title.trim()}</p>
                {c.date.trim() && <p className="shrink-0 text-[11px] text-slate-500">{c.date.trim()}</p>}
              </div>
              {(c.issuer.trim() || c.number.trim()) && <p className="break-words text-[11.5px] text-slate-600">{[c.issuer.trim(), c.number.trim() && `№ ${c.number.trim()}`].filter(Boolean).join(' · ')}</p>}
              {c.description.trim() && <p className="mt-0.5 whitespace-pre-line break-words text-[11.5px] leading-relaxed text-slate-700">{c.description.trim()}</p>}
              {url && <a href={url} target="_blank" rel="noopener noreferrer" className="break-all text-[11px]" style={{ color: accent }}>{displayUrl(url)}</a>}
            </div>
          );
        })}
      </div></section>
  );
  const skills = resume.skills.length > 0 && (
    <section><Title accent={accent} variant={variant}>{t('career.preview.skills')}</Title>
      <ul className="flex flex-wrap gap-1.5">
        {resume.skills.map((s) => (
          <li key={s} className="rounded-md px-2 py-0.5 text-[11.5px] font-medium text-slate-800"
            style={modern ? { backgroundColor: `${accent}1a`, color: accent } : { backgroundColor: '#f1f5f9' }}>{s}</li>
        ))}
      </ul></section>
  );
  const languages = resume.languages.some((x) => x.name.trim()) && (
    <section><Title accent={accent} variant={variant}>{t('career.preview.languages')}</Title>
      <ul className="space-y-1 text-[12px] text-slate-700">
        {resume.languages.filter((x) => x.name.trim()).map((x) => (
          <li key={x.id} className="flex flex-wrap justify-between gap-x-2"><span className="font-medium text-slate-900">{x.name.trim()}</span><span className="text-slate-500">{t(`career.levels.${x.level}`)}</span></li>
        ))}
      </ul></section>
  );

  const name = p.fullName.trim() || t('career.preview.namePlaceholder');

  return (
    <article className="resume-sheet bg-white p-[14mm] text-slate-900 shadow-lg ring-1 ring-slate-200" style={{ width: '210mm', minHeight: '297mm' }} aria-label={t('career.preview.label')}>
      {modern ? (
        <>
          <header className="mb-5">
            <h1 className="break-words text-[30px] font-extrabold leading-tight" style={{ color: accent }}>{name}</h1>
            {p.position.trim() && <p className="mt-0.5 break-words text-[15px] font-medium text-slate-700">{p.position.trim()}</p>}
            <Contacts items={contacts} accent={accent} className="mt-2.5" />
          </header>
          <div className="space-y-5">{about}{experience}{projects}{certificatesBlock}{education}{skills}{languages}</div>
        </>
      ) : (
        <>
          <header className="pb-4" style={{ borderBottom: `3px solid ${accent}` }}>
            <h1 className="break-words text-[26px] font-bold leading-tight">{name}</h1>
            {p.position.trim() && <p className="mt-0.5 break-words text-[15px] font-semibold" style={{ color: accent }}>{p.position.trim()}</p>}
            <Contacts items={contacts} accent={accent} className="mt-2.5" />
          </header>
          <div className="mt-5 grid gap-6" style={{ gridTemplateColumns: 'minmax(0,1fr) 30%' }}>
            <div className="min-w-0 space-y-5">{about}{experience}{projects}{certificatesBlock}</div>
            <aside className="min-w-0 space-y-5 border-l border-slate-200 pl-5">{education}{skills}{languages}</aside>
          </div>
        </>
      )}
    </article>
  );
}
